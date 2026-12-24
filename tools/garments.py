import bpy,bmesh,numpy as np,math
import mh,bl
from bl import *
from scipy.spatial import cKDTree
from mathutils import noise as mnoise, Vector
from mathutils.bvhtree import BVHTree
b=mh.load_base(); W=mh.weights(); BI={n:i for i,n in enumerate(mh.BONES)}
def region(V,group,fn):
    """faces of helper group whose verts all satisfy fn(mask)"""
    ok=fn; idx=[i for i in np.where(b.G==group)[0] if all(ok[v] for v in b.F[i])]
    vs=np.unique(np.concatenate([b.F[i] for i in idx])); re={v:k for k,v in enumerate(vs)}
    return vs,[[re[v] for v in b.F[i]] for i in idx]
def along(V,H,a,c):
    d=H[c]-H[a]; L=np.linalg.norm(d); return ((V-H[a])@(d/L))/L
def noise3(P,scale,seed=0,oct=3):
    return np.array([mnoise.fractal(Vector(p)*scale+Vector((seed*7.1,seed*3.3,seed)),1.0,2.0,oct) for p in P])
def cloth_sim(ob,body,pin,frames=36,shrink=0.0,mass=.25,bend=.4,tension=12,gravity=1.0,dist=.004,selfc=False,q=6):
    vg=ob.vertex_groups.new(name='pin')
    for i,w in enumerate(pin):
        if w>0: vg.add([i],float(w),'REPLACE')
    c=ob.modifiers.new('cloth','CLOTH'); s=c.settings; s.quality=q; s.mass=mass; s.tension_stiffness=tension; s.compression_stiffness=tension; s.shear_stiffness=tension*.5; s.bending_stiffness=bend
    s.vertex_group_mass='pin'; s.shrink_min=shrink; s.air_damping=2; s.effector_weights.gravity=gravity
    c.collision_settings.distance_min=dist; c.collision_settings.use_self_collision=selfc; c.collision_settings.collision_quality=3
    if not any(m.type=='COLLISION' for m in body.modifiers):
        body.modifiers.new('col','COLLISION'); body.collision.thickness_outer=.004; body.collision.thickness_inner=.02
    c.point_cache.frame_end=frames
    sc=bpy.context.scene
    for f in range(1,frames+1): sc.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get(); P=bl.co(bpy.data.objects.new('t',bpy.data.meshes.new_from_object(ob.evaluated_get(dg))))
    ob.modifiers.remove(c); ob.vertex_groups.clear(); bl.setco(ob,P); sc.frame_set(1); return ob
def push_out(ob,body,d):
    """keep garment at least d outside body surface"""
    bm=bmesh.new(); bm.from_mesh(body.data); t=BVHTree.FromBMesh(bm); P=bl.co(ob)
    for i,p in enumerate(P):
        h,n,_,_=t.find_nearest(Vector(p))
        if h is None: continue
        s=(Vector(p)-h).dot(n)
        if s<d: P[i]=np.array(h+n*d) if s>-.03 else P[i]
    bm.free(); bl.setco(ob,P)
def ribbon(name,pts,width,surface,off=.004,seg=80,thick=.0025,taper=None):
    """strap following surface through control points (Blender coords)"""
    from scipy.interpolate import CubicSpline
    pts=np.array(pts); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; cs=CubicSpline(d,pts); t=np.linspace(0,d[-1],seg)
    C=cs(t); bm=bmesh.new(); bm.from_mesh(surface.data); tr=BVHTree.FromBMesh(bm)
    N=[]
    for i in range(seg):
        h,n,_,_=tr.find_nearest(Vector(C[i])); C[i]=np.array(h); N.append(np.array(n))
    N=np.array(N)
    for _ in range(3): C[1:-1]=(C[:-2]+2*C[1:-1]+C[2:])/4; N[1:-1]=(N[:-2]+N[1:-1]*2+N[2:])/4
    N/=np.linalg.norm(N,axis=1)[:,None]; T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; S=np.cross(T,N); S/=np.linalg.norm(S,axis=1)[:,None]
    V=[];F=[];cols=5
    for i in range(seg):
        w=width*(taper(i/(seg-1)) if taper else 1)
        for k in range(cols):
            p=C[i]+S[i]*w*(k/(cols-1)-.5); h,n,_,_=tr.find_nearest(Vector(p)); n=np.array(n)
            q=np.array(h)+N[i]*off; V.append(q)
    n0=len(V)
    for i in range(seg-1):
        for k in range(cols-1): a=i*cols+k; F.append([a,a+cols,a+cols+1,a+1])
    ob=bl.mesh(name,V,F); m=ob.modifiers.new('s','SOLIDIFY'); m.thickness=thick; m.offset=1; bl.apply(ob); bm.free(); fixn(ob); return ob
def fixn(ob):
    bm=bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(ob.data); bm.free()
def box(name,size,loc,bev=.006,rot=(0,0,0),seg=2):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); 
    for v in bm.verts: v.co=Vector((v.co.x*size[0],v.co.y*size[1],v.co.z*size[2]))
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=seg,affect='EDGES')
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); ob.location=loc; ob.rotation_euler=rot
    bl.sel(ob); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); return ob
def torus(name,loc,R,r,rot=(0,0,0),sc=(1,1,1),seg=24,rs=8):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=seg,minor_segments=rs,location=loc,rotation=rot); o=bpy.context.object; o.name=name; o.scale=sc
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); return o
def cyl(name,loc,r,d,rot=(0,0,0),v=16,r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=d,location=loc,rotation=rot); o=bpy.context.object; o.name=name; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); return o
