"""Read the user's own preview figures (gltf json) and our own ink glbs into plain arrays, and put a body on our skeleton."""
import json,base64,struct,io,numpy as np,rig,mh
from PIL import Image
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16)
def acc(d,b,i):
    a=d['accessors'][i]; v=d['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); t=np.dtype(CT[a['componentType']]); n=NC[a['type']]; st=v.get('byteStride') or t.itemsize*n
    r=np.stack([np.frombuffer(b,t,n,o+k*st) for k in range(a['count'])]) if st!=t.itemsize*n else np.frombuffer(b,t,n*a['count'],o).reshape(-1,n)
    if a.get('normalized'): r=np.maximum(r.astype(np.float64)/np.iinfo(t).max,-1)
    return r
def load(p):
    if p.endswith('.json'): d=json.load(open(p)); b=base64.b64decode(d['buffers'][0]['uri'].split(',')[1])
    else:
        r=open(p,'rb').read(); n=struct.unpack('<I',r[12:16])[0]; d=json.loads(r[20:20+n]); b=r[28+n:]
    return d,b
F={'index':'f_index','middle':'f_middle','ring':'f_ring','pinky':'f_pinky','thumb':'thumb'}
def ours(n):
    B={'pelvis':'hips','spine_01':'spine.001','spine_02':'spine.002','spine_03':'spine.003','neck_01':'neck','head':'head'}
    if n in B: return B[n]
    a=n.split('_'); s=a[-1].upper()
    if s not in 'LR': return None
    k={'clavicle':'shoulder','upperarm':'upper_arm','lowerarm':'forearm','hand':'hand','thigh':'thigh','calf':'shin','foot':'foot','ball':'toe'}.get(a[0])
    return f'{k}.{s}' if k else f'{F[a[0]]}.{a[1]}.{s}' if a[0] in F else None
NB=len(mh.BONES); BI={b:i for i,b in enumerate(mh.BONES)}
def figure(p):
    """[(material, P, N, UV, dense W over our bones, tri, morphs)], joint heads"""
    d,b=load(p); nd=d['nodes']; par={c:i for i,n in enumerate(nd) for c in n.get('children',[])}
    G={}
    def g(i):
        if i in G: return G[i]
        n=nd[i]; M=np.eye(4); M[:3,:3]=rig.q2m(n.get('rotation',[0,0,0,1])); M[:3,3]=n.get('translation',[0,0,0]); G[i]=(g(par[i]) if i in par else np.eye(4))@M; return G[i]
    J=d['skins'][0]['joints']; own=p.endswith('.glb'); nm=[(nd[j]['name'].replace('_','.') if False else nd[j]['name']) for j in J]
    if own: U={b.replace('.','_'):b for b in mh.BONES}; nm=[U.get(x) for x in nm]
    else: nm=[ours(x) for x in nm]
    H={n:g(j)[:3,3].copy() for n,j in zip(nm,J) if n}; IB=acc(d,b,d['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1); D=g(J[0])@IB[0]; out=[]
    for m in d['meshes']:
        for q in m['primitives']:
            a=q['attributes']; P=acc(d,b,a['POSITION'])[:,:3]; P=P@D[:3,:3].T+D[:3,3]; N=acc(d,b,a['NORMAL'])[:,:3].astype(float); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; uv=acc(d,b,a['TEXCOORD_0']).astype(float); I=acc(d,b,a['JOINTS_0']).astype(int); w=acc(d,b,a['WEIGHTS_0']).astype(float)
            if w.max()>1.01: w/=255
            W=np.zeros((len(P),NB))
            for k in range(4):
                idx=np.array([BI.get(nm[j],0) if nm[j] else 0 for j in range(len(nm))])[I[:,k]]; np.add.at(W,(np.arange(len(P)),idx),w[:,k])
            mo=[]
            for k,t in enumerate(q.get('targets',[])): mo.append((m['extras']['targetNames'][k],acc(d,b,t['POSITION'])[:,:3]@D[:3,:3].T))
            out.append(dict(mat=d['materials'][q['material']]['name'],P=P,N=N,uv=uv,W=W,T=acc(d,b,q['indices']).reshape(-1,3).astype(int),morphs=mo))
    return out,H,d,b
def image(d,b,i): v=d['bufferViews'][d['images'][i]['bufferView']]; o=v.get('byteOffset',0); return Image.open(io.BytesIO(b[o:o+v['byteLength']]))
def sub(p,keep):
    """only the triangles in keep"""
    T=p['T'][keep]; u,inv=np.unique(T,return_inverse=True); q=dict(p,T=inv.reshape(-1,3)); 
    for k in('P','N','uv','W'): q[k]=p[k][u]
    q['morphs']=[(n,x[u]) for n,x in p['morphs']]; return q
DRAWN={'isaiah_eye.webp'}  # eyes drawn flat, in shadow when the cheek beside them is
def write(path,name,prims,H,mats,fl):
    """prims' `mat` names index into mats: name -> gltf material"""
    import glb
    g=glb.B(); j=g.j; A=rig.bind(H); ms=[];tx=[];im=[];mi={}
    for m,(tex,ds,ro,*cr) in mats.items():
        if tex not in im: im.append(tex); tx.append(dict(extensions=dict(EXT_texture_webp=dict(source=len(im)-1))))
        mi[m]=len(ms); x=dict(name=m,pbrMetallicRoughness=dict(baseColorTexture=dict(index=im.index(tex)),metallicFactor=0,roughnessFactor=ro))
        if ds: x['doubleSided']=True
        if cr: im.append(cr[0]); tx.append(dict(extensions=dict(EXT_texture_webp=dict(source=len(im)-1)))); x['emissiveTexture']=dict(index=len(im)-1)
        if m=='eye' and mats[m][0] in DRAWN: x['extras']=dict(drawn=1)
        ms.append(x)
    al=np.concatenate([p['P'] for p in prims])-[0,fl,0]; mn=al.min(0);mx=al.max(0);sc=float((mx-mn).max()/2);ce=(mn+mx)/2; meshes=[]
    gr={}
    for p in prims: gr.setdefault((p['mat'],bool(p['morphs'])),[]).append(p)
    for (m,hm),ps in gr.items():
        off=0;T=[]
        for p in ps: T.append(p['T']+off); off+=len(p['P'])
        P=np.concatenate([p['P'] for p in ps])-[0,fl,0]; q=np.zeros((len(P),4),np.int16); q[:,:3]=np.round((P-ce)/sc*32767); I,Wq=glb.top4(np.concatenate([p['W'] for p in ps]))
        at=dict(POSITION=g.acc(q,5122,'VEC3',True,34962,True,8),NORMAL=g.acc(glb.i8n(np.concatenate([p['N'] for p in ps])),5120,'VEC3',True,34962,stride=4),TEXCOORD_0=g.acc(np.concatenate([p['uv'] for p in ps]).astype(np.float32),5126,'VEC2',False,34962),JOINTS_0=g.acc(I,5121,'VEC4',False,34962),WEIGHTS_0=g.acc(Wq,5121,'VEC4',True,34962))
        T=np.concatenate(T).astype(np.uint16).ravel(); assert off<65535; pr=dict(attributes=at,indices=g.acc(T,5123,'SCALAR',target=34963),material=mi[m]); me=dict(name=m,primitives=[pr])
        if hm:
            pr['targets']=[]; nm=[x[0] for x in ps[0]['morphs']]
            for k in range(len(nm)):
                D=np.concatenate([p['morphs'][k][1] for p in ps]); dq=np.zeros((len(D),4),np.int16); dq[:,:3]=np.round(np.clip(D/sc,-1,1)*32767); pr['targets'].append(dict(POSITION=g.acc(dq,5122,'VEC3',True,34962,True,8)))
            me['weights']=[0]*len(nm); me['extras']=dict(targetNames=nm)
        meshes.append(me)
    H={k:v-np.array([0,fl,0]) for k,v in H.items()}; n0=len(meshes); nodes=[dict(name=f'{name}_{me["name"]}',mesh=i,skin=0) for i,me in enumerate(meshes)]; nodes.append(dict(name='root',children=[])); bi={'root':n0}; AR=dict(A,root=np.eye(3)); HR=dict(H,root=np.zeros(3))
    for b_ in mh.BONES: bi[b_]=len(nodes); nodes.append(dict(name=b_.replace('.','_')))
    for b_ in mh.BONES:
        p=rig.parent(b_); p=p if p in bi else 'root'; nodes[bi[p]].setdefault('children',[]).append(bi[b_]); nodes[bi[b_]].update(translation=[round(float(x),6) for x in AR[p].T@(HR[b_]-HR[p])],rotation=[round(float(x),6) for x in rig.m2q(AR[p].T@AR[b_])])
    ib=[]
    for b_ in mh.BONES: M=np.eye(4);M[:3,:3]=A[b_].T;M[:3,3]=-A[b_].T@H[b_]; D=np.eye(4);D[:3,:3]*=sc;D[:3,3]=ce; ib.append((M@D).T.ravel())
    j['skins']=[dict(joints=[bi[b_] for b_ in mh.BONES],inverseBindMatrices=g.acc(np.array(ib,np.float32),5126,'MAT4'),skeleton=n0)]
    j.update(meshes=meshes,nodes=nodes,materials=ms,textures=tx,images=[dict(uri=x) for x in im],scenes=[dict(nodes=list(range(n0+1)))],scene=0); g.write(path)
