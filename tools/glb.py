"""Minimal GLB writer for skinned characters (quantised attributes, external webp textures)."""
import json,struct,numpy as np,mh,rig,bl
class B:
    def __init__(s): s.bin=bytearray(); s.j=dict(asset=dict(version='2.0',generator='unbound-tools'),buffers=[],bufferViews=[],accessors=[],extensionsUsed=['KHR_mesh_quantization','EXT_texture_webp'],extensionsRequired=['KHR_mesh_quantization'])
    def acc(s,a,ct,ty,norm=False,target=None,mm=False,stride=None):
        while len(s.bin)%4: s.bin.append(0)
        off=len(s.bin); raw=a.tobytes(); s.bin+=raw; bv=dict(buffer=0,byteOffset=off,byteLength=len(raw)); 
        if target: bv['target']=target
        if stride: bv['byteStride']=stride
        s.j['bufferViews'].append(bv); ac=dict(bufferView=len(s.j['bufferViews'])-1,componentType=ct,count=len(a),type=ty)
        if norm: ac['normalized']=True
        if mm: ac['min']=[float(x) for x in np.asarray(a)[:, :3].min(0)] if a.ndim>1 else [float(a.min())]; ac['max']=[float(x) for x in np.asarray(a)[:, :3].max(0)] if a.ndim>1 else [float(a.max())]
        s.j['accessors'].append(ac); return len(s.j['accessors'])-1
    def write(s,path):
        while len(s.bin)%4: s.bin.append(0)
        s.j['buffers']=[dict(byteLength=len(s.bin))]; js=json.dumps(s.j,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
        open(path,'wb').write(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(s.bin))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(s.bin),b'BIN\0')+bytes(s.bin))
def i8n(n): 
    a=np.zeros((len(n),4),np.int8); a[:,:3]=np.round(np.clip(n,-1,1)*127); return a
def top4(Wm):
    i=np.argsort(-Wm,1)[:,:4]; w=np.take_along_axis(Wm,i,1); w/=w.sum(1)[:,None]+1e-12; q=np.round(w*255).astype(int); q[:,0]+=255-q.sum(1); i=np.where(q>0,i,0); return i.astype(np.uint8),q.astype(np.uint8)
def write_char(path,cfg,prims,H,A,fl):
    g=B(); j=g.j; name=cfg['name']; tx=[];im=[];mats=[];mi={}
    def texi(f): im.append(dict(uri=f)); tx.append(dict(extensions=dict(EXT_texture_webp=dict(source=len(im)-1)))); return len(tx)-1
    for m in dict.fromkeys(p['mat'] for p in prims):
        mi[m]=len(mats); d=dict(name=m)
        if cfg.get('ink') and m in('outfit','skin'):
            d.update(pbrMetallicRoughness=dict(baseColorTexture=dict(index=texi(f"{name}_{'o' if m=='outfit' else 's'}_d.webp")),metallicFactor=0,roughnessFactor=.85),**(dict(doubleSided=True) if m=='outfit' else {}))
        elif m in('outfit','skin'):
            k='o' if m=='outfit' else 's'; t=texi(f'{name}_{k}_m.webp'); d.update(pbrMetallicRoughness=dict(baseColorTexture=dict(index=texi(f'{name}_{k}_d.webp')),metallicRoughnessTexture=dict(index=t)),normalTexture=dict(index=texi(f'{name}_{k}_n.webp')))
            if m=='outfit': d['occlusionTexture']=dict(index=t); d['doubleSided']=True
        elif m=='eye': d.update(pbrMetallicRoughness=dict(baseColorTexture=dict(index=texi(cfg.get('eyetex','eye_brown.webp'))),metallicFactor=0,roughnessFactor=.18))
        else: d.update(pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.9))
        mats.append(d)
    # merge prims of same material + morph layout
    allp=np.concatenate([bl.fromB(p['pos']) for p in prims]); allp[:,1]-=fl; mn=allp.min(0);mx=allp.max(0); sc=float((mx-mn).max()/2); ce=(mn+mx)/2
    meshes=[];nodes=[]
    groups={}
    for p in prims: groups.setdefault((p['mat'],bool(p.get('morphs'))),[]).append(p)
    for (m,hm),ps in groups.items():
        off=0;T=[]
        for p in ps: T.append(np.asarray(p['tri'])+off); off+=len(p['pos'])
        P=np.concatenate([bl.fromB(p['pos']) for p in ps]); P[:,1]-=fl; N=np.concatenate([bl.fromB(p['nor']) for p in ps]); U=np.concatenate([p['uv'] for p in ps]); Wm=np.concatenate([p['W'] for p in ps]); T=np.concatenate(T)
        q=np.zeros((len(P),4),np.int16); q[:,:3]=np.round((P-ce)/sc*32767); I,Wq=top4(Wm); at=dict(POSITION=g.acc(q,5122,'VEC3',True,34962,True,8),NORMAL=g.acc(i8n(N),5120,'VEC3',True,34962,stride=4),TEXCOORD_0=g.acc(np.c_[U[:,0],1-U[:,1]].astype(np.float32),5126,'VEC2',False,34962),JOINTS_0=g.acc(I,5121,'VEC4',False,34962),WEIGHTS_0=g.acc(Wq,5121,'VEC4',True,34962))
        if 'col' in ps[0]: at['COLOR_0']=g.acc((np.concatenate([p['col'] for p in ps])*255).astype(np.uint8),5121,'VEC4',True,34962)
        T=T.astype(np.uint16 if len(P)<65535 else np.uint32).ravel(); pr=dict(attributes=at,indices=g.acc(T,5123 if T.dtype==np.uint16 else 5125,'SCALAR',target=34963),material=mi[m]); me=dict(name=m,primitives=[pr])
        if hm:
            pr['targets']=[]; nm=[x[0] for x in ps[0]['morphs']]
            for k in range(len(nm)):
                D=np.concatenate([bl.fromB(p['morphs'][k][1]) for p in ps]); dq=np.zeros((len(D),4),np.int16); dq[:,:3]=np.round(np.clip(D/sc,-1,1)*32767); pr['targets'].append(dict(POSITION=g.acc(dq,5122,'VEC3',True,34962,True,8)))
            me['weights']=[0]*len(nm); me['extras']=dict(targetNames=nm)
        meshes.append(me)
    # skeleton
    bi={};n0=len(meshes); nodes=[dict(name=f'{name}_{me["name"]}',mesh=i,skin=0) for i,me in enumerate(meshes)]
    nodes.append(dict(name='root',children=[])); bi['root']=len(nodes)-1; AR=dict(A,root=np.eye(3)); HR=dict(H,root=np.zeros(3))
    for b_ in mh.BONES: bi[b_]=len(nodes); nodes.append(dict(name=b_.replace('.','_')))
    for b_ in mh.BONES:
        p=rig.parent(b_); p=p if p in bi else 'root'; nodes[bi[p]].setdefault('children',[]).append(bi[b_])
        t=AR[p].T@(HR[b_]-HR[p]); r=rig.m2q(AR[p].T@AR[b_]); nodes[bi[b_]].update(translation=[round(float(x),6) for x in t],rotation=[round(float(x),6) for x in r])
    ib=[]
    for b_ in mh.BONES:
        M=np.eye(4);M[:3,:3]=A[b_].T;M[:3,3]=-A[b_].T@H[b_]; D=np.eye(4); D[:3,:3]*=sc; D[:3,3]=ce; ib.append((M@D).T.ravel())
    j['skins']=[dict(joints=[bi[b_] for b_ in mh.BONES],inverseBindMatrices=g.acc(np.array(ib,np.float32),5126,'MAT4'),skeleton=bi['root'])]
    j.update(meshes=meshes,nodes=nodes,materials=mats,textures=tx,images=im,scenes=[dict(nodes=list(range(n0+1)))],scene=0); g.write(path)
