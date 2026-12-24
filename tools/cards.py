"""Render plants to alpha cards: Poly Haven CC0 ferns/grass plus original cotton, oak, pine, cypress, moss and reeds."""
import bpy,sys,numpy as np,math,bl,props
from bl import *; from PIL import Image; from chars import tube
rng=np.random.default_rng(3)
def bake_mats():
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        b=m.node_tree.nodes.get('Principled BSDF'); 
        if b: b.inputs['Roughness'].default_value=1; b.inputs['Specular IOR Level'].default_value=0
        for l in list(m.node_tree.links):
            if l.to_node==b and l.to_socket.name in('Metallic','Roughness'): m.node_tree.links.remove(l)
        if b: b.inputs['Metallic'].default_value=0
def leaf(kind,L,W,col,fold=.25):
    if kind=='oak': p=[(0,0),(.12,.10),(.25,.26),(.33,.20),(.46,.42),(.55,.30),(.70,.44),(.80,.28),(.92,.24),(1,0)]
    elif kind=='cotton': p=[(0,0),(.08,.35),(.30,.62),(.38,.30),(.60,.42),(.62,.18),(1,0)]
    elif kind=='slim': p=[(0,0),(.2,.5),(.6,.45),(1,0)]
    V=[(0,0,0)]+[(x*L,y*W,abs(y)*W*fold) for x,y in p[1:-1]]+[(L,0,0)]+[(x*L,-y*W,abs(y)*W*fold) for x,y in p[1:-1][::-1]]; n=len(V); return V,[list(range(n))]
def scatter(items,name,mat):
    V=[];F=[]
    for (vs,fs),M in items:
        o=len(V); V+=[tuple(M@Vector(v)) for v in vs]; F+=[[i+o for i in f] for f in fs]
    ob=bl.mesh(name,V,F); bl.setmat(ob,mat); return ob
def lmat(n,cols,sc=30):
    m=bl.mat(n,cols[0],1); nt=m.node_tree; b=nt.nodes['Principled BSDF']; no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=sc; r=nt.nodes.new('ShaderNodeValToRGB'); el=r.color_ramp.elements; el[0].position=.3;el[1].position=.7; el[0].color=(*cols[0],1); el[1].color=(*cols[1],1); 
    if len(cols)>2: e=el.new(.5); e.color=(*cols[2],1)
    g=nt.nodes.new('ShaderNodeNewGeometry'); a=nt.nodes.new('ShaderNodeVectorMath'); a.operation='ADD'; nt.links.new(g.outputs['Position'],a.inputs[0]); nt.links.new(g.outputs['Random Per Island'],a.inputs[1]); nt.links.new(a.outputs[0],no.inputs[0]); nt.links.new(no.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Base Color']); return m
def rmat(d,roll=0): d=Vector(d).normalized(); return d.to_track_quat('X','Z').to_matrix().to_4x4()@Matrix.Rotation(roll,4,'X')
def shot(path,w,h,cx=0,cz=None,res=512,az=0):
    sc=bpy.context.scene; bake_mats(); sc.render.engine='CYCLES'; sc.cycles.samples=40; sc.cycles.use_denoising=False; sc.render.film_transparent=True; sc.render.resolution_x=int(res*w/max(w,h)); sc.render.resolution_y=int(res*h/max(w,h)); sc.cycles.max_bounces=2
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=max(w,h); o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); o.location=(cx-math.sin(az)*6,-math.cos(az)*6,h/2 if cz is None else cz); o.rotation_euler=(math.pi/2,0,-az); sc.camera=o
    sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; sc.world.node_tree.nodes[0].inputs[0].default_value=(1,1,1,1); sc.world.node_tree.nodes[0].inputs[1].default_value=1.0; sc.view_settings.view_transform='Standard'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=path; bpy.ops.render.render(write_still=True)
def ph(name,keep=None,n=1,spread=0,tilt=0,sc=1):
    bl.reset(); obs=props.load(name,keep,60000); bl.sel(*obs); bpy.ops.object.join(); o=obs[0]; P=bl.co(o); P-=np.array([P[:,0].mean(),P[:,1].mean(),P[:,2].min()]); bl.setco(o,P*sc)
    for k in range(n-1): d=o.copy(); bpy.context.collection.objects.link(d); d.location=(rng.uniform(-spread,spread),rng.uniform(-spread,spread)*.5,0); d.rotation_euler=(rng.uniform(-tilt,tilt),rng.uniform(-tilt,tilt),rng.uniform(0,6.28)); d.scale=(rng.uniform(.7,1.15),)*3
    return o
T='/tmp/cards/'; import os; os.makedirs(T,exist_ok=True)
def c_fern(): ph('fern_02',[0],3,.25,.2); shot(T+'fern.png',1.5,.62)
def c_grass(): ph('grass_medium_01',[0],34,.44,.15,1.25); shot(T+'grass.png',1.0,.5)
def c_shrub(): ph('shrub_03',None,8,.34,.3,1.6); shot(T+'shrub.png',1.2,.9)
def c_nettle(): ph('nettle_plant',[0,1,2],9,.28,.12,2.4); shot(T+'weed.png',.9,.75)
def c_cotton():
    bl.reset(); st=lmat('st',[(.10,.055,.03),(.19,.11,.06)]); lf=lmat('lf',[(.055,.075,.018),(.17,.10,.03),(.09,.10,.025)],14); bo=lmat('bo',[(.72,.68,.58),(.86,.83,.76)],60); bu=lmat('bu',[(.16,.09,.045),(.25,.15,.08)]); tb=[];lv=[];bolls=[];burs=[]
    top=Vector((.02,0,1.05)); main=[Vector((0,0,0)),Vector((.01,.01,.35)),Vector((-.01,0,.7)),top]; tb.append(tube(main,[.010,.008,.006,.003],6))
    for i in range(17):
        z=.16+i*.052; a=i*2.4; L=(.34-.20*abs(z-.45)/.6)*rng.uniform(.8,1.15); d=Vector((math.cos(a),math.sin(a)*.7,.42)); p=Vector((0,0,z)); q1=p+d*L*.5; q2=p+d*L+Vector((0,0,.02)); tb.append(tube([p,q1,q2],[.0042,.003,.0018],5))
        for _ in range(3): b=p+d*L*rng.uniform(.3,1.05); s=rng.uniform(.05,.085); lv.append((leaf('cotton',s*1.25,s*.95,0),Matrix.Translation(b)@rmat((math.cos(a+rng.uniform(-1,1)),math.sin(a+rng.uniform(-1,1)),rng.uniform(-.8,.2)),rng.uniform(-.6,.6))))
        if i%5!=4:
            for lob in range(4): an=lob*1.57+a; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.0215*rng.uniform(.85,1.2),location=q2+Vector((math.cos(an)*.014,math.sin(an)*.014,rng.uniform(-.004,.010)))); s_=bpy.context.object; P=bl.co(s_); P+=bl.normals(s_)*(np.random.default_rng(i*9+lob).normal(size=len(P))*.0022)[:,None]; bl.setco(s_,P); bolls.append(s_)
            for lob in range(4): an=lob*1.57+a+.78; burs.append((leaf('slim',.036,.014,0),Matrix.Translation(q2-Vector((0,0,.012)))@rmat((math.cos(an),math.sin(an),.2))))
    for o in tb: bl.setmat(o,st)
    for o in bolls: bl.setmat(o,bo)
    scatter(lv,'lv',lf); scatter(burs,'bu',bu); shot(T+'cotton.png',.95,1.18)
def cluster(kind):
    bl.reset(); br=lmat('br',[(.075,.055,.04),(.13,.10,.075)])
    if kind=='oak': lf=lmat('lf',[(.028,.042,.012),(.085,.085,.024),(.05,.062,.016)],9)
    elif kind=='pine': lf=lmat('lf',[(.022,.040,.014),(.055,.075,.026)],9)
    else: lf=lmat('lf',[(.10,.055,.022),(.16,.085,.03),(.09,.075,.028)],9)   # cypress in autumn rust
    tb=[];lv=[]
    def grow(p,d,L,r,lev):
        pts=[p];q=p.copy()
        for k in range(4): d=(d+Vector(rng.normal(size=3))*.22).normalized(); q=q+d*L/4; pts.append(q.copy())
        tb.append(tube(pts,[r,r*.85,r*.7,r*.5,r*.3],5))
        if lev<2:
            for k in range(5): i=rng.integers(1,5); grow(pts[i],(d+Vector(rng.normal(size=3))*.95).normalized(),L*.55,r*.5,lev+1)
        for k in range(26 if lev==2 else 10):
            u=rng.uniform(.15,1); i=min(3,int(u*4)); b=pts[i].lerp(pts[i+1],u*4-i); dd=(d*.6+Vector(rng.normal(size=3))).normalized()
            if kind=='oak': s=rng.uniform(.045,.08); lv.append((leaf('oak',s,s*.62,0),Matrix.Translation(b)@rmat(dd,rng.uniform(-1.5,1.5))))
            elif kind=='pine':
                for _ in range(7): dn=(d*.9+Vector(rng.normal(size=3))*.75).normalized(); lv.append((leaf('slim',rng.uniform(.10,.17),.0045,0),Matrix.Translation(b)@rmat(dn)))
            else:
                for _ in range(3): dn=(d*.3+Vector(rng.normal(size=3))*.8+Vector((0,0,-.3))).normalized(); lv.append((leaf('slim',rng.uniform(.05,.09),.010,0),Matrix.Translation(b)@rmat(dn)))
    for k in range(5): grow(Vector((0,0,.12)),Vector((rng.uniform(-1,1),rng.uniform(-.5,.5),rng.uniform(.35,1.2))).normalized(),.52,.012,0)
    for o in tb: bl.setmat(o,br)
    scatter(lv,'lv',lf); shot(T+kind+'.png',1.35,1.2,cz=.62)
def c_moss():
    bl.reset(); m=lmat('m',[(.16,.17,.125),(.30,.31,.24),(.22,.23,.17)],25); tb=[]
    for k in range(260):
        x=rng.normal()*.13; y=rng.normal()*.05; L=(1.0-abs(x)*1.9)*rng.uniform(.45,1.0); p=Vector((x,y,1.15-abs(x)*.3)); pts=[p.copy()]; d=Vector((0,0,-1))
        for i in range(9): d=(d+Vector((rng.normal()*.35-x*.12,rng.normal()*.3,0))); d.z=-1.3; d.normalize(); p=p+d*L/9; pts.append(p.copy())
        tb.append((pts,[.0042]*9+[.001]))
    V=[];F=[]
    for pts,r in tb:
        for i,p in enumerate(pts):
            for a in range(3): V.append((p.x+math.cos(a*2.1)*r[i],p.y+math.sin(a*2.1)*r[i],p.z))
        o=len(V)-len(pts)*3
        for i in range(len(pts)-1):
            for a in range(3): b=(a+1)%3; F.append([o+i*3+a,o+i*3+b,o+i*3+3+b,o+i*3+3+a])
    o=bl.mesh('moss',V,F); bl.setmat(o,m); shot(T+'moss.png',.85,1.2)
def c_reed():
    bl.reset(); m=lmat('m',[(.075,.085,.028),(.20,.16,.07),(.12,.12,.045)],7); ca=lmat('c',[(.10,.05,.025),(.15,.075,.035)]); lv=[]
    for k in range(75):
        x=rng.normal()*.20;y=rng.normal()*.08;L=rng.uniform(.7,1.35);b=rng.normal()*.35; V=[];F=[]
        for i in range(8): u=i/7; w=.009*(1-u)**.6+.001; cx=x+b*u*u*.6; z=L*(u-.18*abs(b)*u*u); V+=[(cx-w,y,z),(cx+w,y,z)]
        for i in range(7): F.append([i*2,i*2+1,i*2+3,i*2+2])
        o=bl.mesh('r',V,F); bl.setmat(o,m)
        if k%11==0: t=tube([Vector((x,y,L*.98)),Vector((x+.005,y,L*.98+.05)),Vector((x+.008,y,L*.98+.14))],[.011,.013,.010],6); bl.setmat(t,ca)
    shot(T+'reed.png',1.2,1.4)
F_=dict(fern=c_fern,grass=c_grass,shrub=c_shrub,weed=c_nettle,cotton=c_cotton,oak=lambda:cluster('oak'),pine=lambda:cluster('pine'),cypress=lambda:cluster('cypress'),moss=c_moss,reed=c_reed)
if __name__=='__main__':
    if sys.argv[1]!='pack':
        for k in sys.argv[1:]: F_[k](); print(k,'done')
    else:
        # 4x3 atlas of 512 cells; keep each card's aspect, anchored bottom centre
        from scipy import ndimage as ndi; order=['fern','grass','shrub','weed','cotton','oak','pine','cypress','moss','reed']; A=np.zeros((1536,2048,4),np.float32); info={}
        for i,k in enumerate(order):
            im=Image.open(T+k+'.png').convert('RGBA'); im.thumbnail((500,500),Image.LANCZOS); a=np.asarray(im).astype(np.float32)/255; al=a[...,3]; ix=ndi.distance_transform_edt(al<.5,return_distances=False,return_indices=True); rgb=a[...,:3][tuple(ix)]; h,w=al.shape; cx,cy=(i%4)*512,(i//4)*512; x0=cx+(512-w)//2; y0=cy+506-h
            A[cy:cy+512,cx:cx+512,:3]=rgb.reshape(-1,3).mean(0); A[y0:y0+h,x0:x0+w]=np.dstack([rgb,al]); info[k]=[x0/2048,1-(y0+h)/1536,(x0+w)/2048,1-y0/1536]
        import json; json.dump(info,open(props.OUT+'/cards.json','w')); Image.fromarray((A.clip(0,1)*255).astype(np.uint8),'RGBA').save(props.OUT+'/cards.webp',quality=82,method=5); Image.alpha_composite(Image.new('RGBA',(2048,1536),(70,80,95,255)),Image.fromarray((A.clip(0,1)*255).astype(np.uint8),'RGBA')).convert('RGB').resize((1366,1024)).save('/tmp/cards.jpg')
