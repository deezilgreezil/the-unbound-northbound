import json,numpy as np,rig,mh
P='/root/work/dl/ual/glTF/AnimationLibrary_Godot_Standard'
g=json.load(open(P+'.gltf')); B=open(P+'.bin','rb').read() if True else None
def acc(i):
    a=g['accessors'][i]; bv=g['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]; ct={5126:np.float32,5123:np.uint16,5122:np.int16}[a['componentType']]
    off=bv.get('byteOffset',0)+a.get('byteOffset',0); d=np.frombuffer(B,ct,a['count']*n,off).reshape(-1,n).astype(float)
    return d
NODE=[n['name'].replace('DEF-','') for n in g['nodes']]
def slerp(a,b,t):
    d=(a*b).sum(-1,keepdims=True); b=np.where(d<0,-b,b); r=a*(1-t)+b*t; return r/np.linalg.norm(r,axis=-1,keepdims=True)
def clip(name,fps=30):
    """returns dict(dur, rot {bone:(n,4)}, pos (n,3) hips local)"""
    A=next(a for a in g['animations'] if a['name']==name); dur=max(g['accessors'][s['input']]['max'][0] for s in A['samplers']); n=int(round(dur*fps))+1; T=np.linspace(0,dur,n); rot={};pos=None
    for c in A['channels']:
        s=A['samplers'][c['sampler']]; b=NODE[c['target']['node']]; t=acc(s['input'])[:,0]; v=acc(s['output'])
        if s.get('interpolation')=='CUBICSPLINE': v=v.reshape(-1,3,v.shape[1])[:,1]
        i=np.clip(np.searchsorted(t,T,'right')-1,0,max(0,len(t)-2)); j=np.minimum(i+1,len(t)-1); f=np.where(t[j]>t[i],(T-t[i])/np.where(t[j]>t[i],t[j]-t[i],1),0).clip(0,1)[:,None]
        if c['target']['path']=='rotation': rot[b]=slerp(v[i],v[j],f)
        if c['target']['path']=='translation' and b in('hips','root'): 
            if b=='hips': pos=v[i]*(1-f)+v[j]*f
            else: rot['_rootpos']=v[i]*(1-f)+v[j]*f
    for b in ['root']+mh.BONES:
        if b not in rot: rot[b]=np.tile(np.array(rig.R[rig.IDX[b]]['r']),(n,1))
    if pos is None: pos=np.tile(np.array(rig.R[rig.IDX['hips']]['t']),(n,1))
    return dict(name=name,dur=dur,rot=rot,pos=pos,fps=fps,n=n)
if __name__=='__main__':
    print(g['buffers'][0].get('uri'))
    for a in g['animations']:
        c=clip(a['name']); G=c['rot']['root'][0]; rp=c['rot'].get('_rootpos'); print(a['name'],c['n'],c['pos'].min(0).round(2),c['pos'].max(0).round(2),'root',G.round(2), None if rp is None else np.ptp(rp,axis=0).round(2))
