"""Merge Poly Haven CC0 props into one atlas (static props) and one for hand tools."""
import bpy,glob,sys,json,numpy as np,bl,glb,math
from bl import *; from PIL import Image; import paint as pt
PM='/root/work/pm/'; OUT='/root/work/out/world'; import os; os.makedirs(OUT,exist_ok=True)
def load(name,keep=None,tris=600):
    bpy.ops.import_scene.gltf(filepath=glob.glob(PM+name+'/*.gltf')[0]); obs=[o for o in bpy.context.selected_objects if o.type=='MESH']; allo=list(bpy.context.selected_objects)
    if keep is not None: obs=[o for i,o in enumerate(obs) if (i in keep if isinstance(keep,list) else not any(x in o.name for x in keep.split(',')))]
    for o in obs: 
        mw=o.matrix_world.copy(); o.parent=None; o.data=o.data.copy(); o.data.transform(mw); o.matrix_world=Matrix.Identity(4)
    for o in allo:
        if o not in obs: bpy.data.objects.remove(o)
    out=[]
    for o in obs:
        t=sum(len(p.vertices)-2 for p in o.data.polygons); out.append((o,t))
    T=sum(t for _,t in out)
    for o,t in out:
        if T>tris: d=o.modifiers.new('d','DECIMATE'); d.ratio=max(.004,tris/T); bl.apply(o)
    return [o for o,_ in out]
def arr(o):
    me=o.data; me.calc_loop_triangles(); n=len(me.loop_triangles); tl=np.empty(n*3,int); me.loop_triangles.foreach_get('loops',tl); lv=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',lv); P=bl.co(o)[lv[tl]]; N=np.empty(len(me.loops)*3); me.corner_normals.foreach_get('vector',N); N=N.reshape(-1,3)[tl]; U=np.empty(len(me.loops)*2,np.float32); me.uv_layers[0].data.foreach_get('uv',U); U=U.reshape(-1,2)[tl]; return P,N,U
def dedupe(P,N,U):
    k=np.c_[np.round(P*20000),np.round(N*60),np.round(U*8192)]; _,i,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); return P[i],N[i],U[i],inv.ravel().reshape(-1,3)
def atlas(name,items,cols,cell,q=(84,86,78)):
    """items: (key, model, keep, tris, fix(P)->P)"""
    rows=(len(items)+cols-1)//cols; W,H=cols*cell,rows*cell; D=np.zeros((H,W,3),np.float32);N_=np.zeros((H,W,3),np.float32)+np.array((.5,.5,1));M=np.zeros((H,W,3),np.float32)+np.array((1,.8,0)); g=glb.B(); j=g.j; j['meshes']=[];j['nodes']=[]; info={}
    for k,(key,mdl,keep,tris,fix) in enumerate(items):
        bl.reset(); obs=load(mdl,keep,tris); P,N,U=[np.concatenate(x) for x in zip(*[arr(o) for o in obs])]; P=bl.fromB(P);N=bl.fromB(N)
        if fix: P,N=fix(P,N)
        cx,cy=k%cols,k//cols; U=U-np.floor(U.min(0)+1e-4) if U.min()<-.01 or U.max()>1.01 else U; print(key,len(P)//3,'uv',U.min(0).round(2),U.max(0).round(2),'size',np.ptp(P,axis=0).round(2)); U=np.clip(U,0.002,.998)
        U2=np.c_[(cx+U[:,0])/cols,1-(cy+(1-U[:,1]))/rows]; P,N,U2,T=dedupe(P,N,U2)
        fs=glob.glob(PM+mdl+'/textures/*'); f=lambda s:next((x for x in fs if s in x),None); sl=(slice(cy*cell,(cy+1)*cell),slice(cx*cell,(cx+1)*cell)); im=lambda p,m='RGB':np.asarray(Image.open(p).convert(m).resize((cell,cell),Image.LANCZOS)).astype(np.float32)/255
        D[sl]=im(f('_diff')); 
        if f('_nor'): N_[sl]=im(f('_nor'))
        if f('_arm'): M[sl]=im(f('_arm'))
        elif f('_rough'): M[sl][...,1]=im(f('_rough'))[...,1]
        mn,mx=P.min(0),P.max(0); a=dict(POSITION=g.acc(P.astype(np.float32),5126,'VEC3',mm=True,target=34962),NORMAL=g.acc(glb.i8n(N),5120,'VEC3',True,34962,stride=4),TEXCOORD_0=g.acc(np.c_[U2[:,0],1-U2[:,1]].astype(np.float32),5126,'VEC2',target=34962)); j['meshes'].append(dict(name=key,primitives=[dict(attributes=a,indices=g.acc(T.astype(np.uint16).ravel(),5123,'SCALAR',target=34963))])); j['nodes'].append(dict(name=key,mesh=k)); info[key]=[mn.round(3).tolist(),mx.round(3).tolist()]
    j['scenes']=[dict(nodes=list(range(len(items))))]; j['scene']=0; j['extensionsUsed']=['KHR_mesh_quantization']; g.write(f'{OUT}/{name}.glb'); pt.save(D,f'{OUT}/{name}_d.webp',q[0]);pt.save(N_,f'{OUT}/{name}_n.webp',q[1]);pt.save(M,f'{OUT}/{name}_m.webp',q[2]); print(name,W,H,len(g.bin)//1024,'KB')
def ground(P,N): P=P-np.array([(P[:,0].min()+P[:,0].max())/2,P[:,1].min(),(P[:,2].min()+P[:,2].max())/2]); return P,N
def longz(P,N):   # lay longest horizontal axis along z
    if np.ptp(P[:,0])>np.ptp(P[:,2]): P=P[:,[2,1,0]]*np.array([1,1,-1]);N=N[:,[2,1,0]]*np.array([1,1,-1])
    return ground(P,N)
if __name__=='__main__':
    w=sys.argv[1]
    if w=='a':
        atlas('props',[('barrel','wine_barrel_01','base,bung',1000,ground),('crate','wooden_crate_02',None,420,longz),('bucket','wooden_bucket_02',[0],420,ground),('stump','tree_stump_01',None,600,ground),('lantern','wooden_lantern_01',None,520,ground),('oillamp','vintage_oil_lamp',None,620,ground),('table','wooden_table_02',None,500,ground),('chair','Rockingchair_01',None,520,ground),('ladder','wooden_ladder',None,700,ground),('stool','wooden_stool_01',None,340,ground),('basket','wicker_basket_01',None,1500,ground),('wheel','spinning_wheel_01',None,1300,ground),('pot','brass_pot_01',None,420,ground),('jug','jug_01',None,360,ground),('log','dead_tree_trunk',None,520,longz),('rock','rock_moss_set_01',[0],420,ground)],4,512)
    else:
        atlas('tools',[('hammer','cross_pein_hammer',None,1200,None),('hatchet','hatchet',None,1100,None),('axe','wooden_axe',None,1200,None),('sledge','sledgehammer_01',None,900,None)],2,512,(88,88,82))
