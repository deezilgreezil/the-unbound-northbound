"""Blender helpers (headless bpy)."""
import bpy, bmesh, numpy as np, math, os
from mathutils import Vector, Matrix
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def toB(V): V=np.asarray(V)*0.1; return np.stack([V[:,0],-V[:,2],V[:,1]],1)
def fromB(P): P=np.asarray(P); return np.stack([P[:,0],P[:,2],-P[:,1]],1)   # metres, Y up, +Z front
def mesh(name,V,F,uv=None,mats=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],[list(f) for f in F]); me.update()
    if uv is not None:
        l=me.uv_layers.new(name='UV'); l.data.foreach_set('uv',np.asarray(uv,dtype=np.float32).ravel())
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); return ob
def sel(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]
def apply(ob,mod=None):
    sel(ob)
    for m in list(ob.modifiers):
        if mod is None or m.name==mod: bpy.ops.object.modifier_apply(modifier=m.name)
def co(ob):
    a=np.empty(len(ob.data.vertices)*3); ob.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
def setco(ob,a): ob.data.vertices.foreach_set('co',np.asarray(a).ravel()); ob.data.update()
def normals(ob):
    a=np.empty(len(ob.data.vertices)*3); ob.data.vertices.foreach_get('normal',a); return a.reshape(-1,3)
def smooth(ob):
    ob.data.polygons.foreach_set('use_smooth',[True]*len(ob.data.polygons))
def mat(name,color=(.5,.5,.5),rough=.8,metal=0,img=None,nodes=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if img:
        t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(img) if isinstance(img,str) else img
        m.node_tree.links.new(t.outputs[0],b.inputs['Base Color'])
    return m
def setmat(ob,m): ob.data.materials.clear(); ob.data.materials.append(m)
def render(path,cam,look,size=(600,800),lens=50,samples=24,lights=None,world=.35):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.device='CPU'
    sc.render.resolution_x,sc.render.resolution_y=size
    for o in [o for o in bpy.data.objects if o.name.startswith('_r')]: bpy.data.objects.remove(o)
    c=bpy.data.cameras.new('_rc'); c.lens=lens; co_=bpy.data.objects.new('_rcam',c); bpy.context.collection.objects.link(co_)
    co_.location=cam; d=Vector(look)-Vector(cam); co_.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); sc.camera=co_
    for i,(p,e,s,col) in enumerate(lights or [((2,-3,3),180,1.2,(1,.93,.85)),((-3,-1.5,2),60,1.5,(.75,.85,1)),((0,3,3),150,1,(.8,.9,1))]):
        l=bpy.data.lights.new('_rl','AREA'); l.energy=e; l.size=s; l.color=col; lo=bpy.data.objects.new(f'_rl{i}',l); bpy.context.collection.objects.link(lo)
        lo.location=p; lo.rotation_euler=(Vector(look)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    if not sc.world: sc.world=bpy.data.worlds.new('w')
    sc.world.use_nodes=True; bg=sc.world.node_tree.nodes.get('Background') or sc.world.node_tree.nodes[0]
    bg.inputs[0].default_value=(.25,.27,.3,1); bg.inputs[1].default_value=world
    sc.view_settings.view_transform='AgX'; sc.render.filepath=path; sc.render.image_settings.file_format='JPEG'; bpy.ops.render.render(write_still=True)
