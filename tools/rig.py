"""Skeleton in the animation library's bone frames, bound to a MakeHuman A-pose."""
import json,numpy as np, mh
def q2m(q):
    x,y,z,w=q; n=(x*x+y*y+z*z+w*w)**.5; x/=n;y/=n;z/=n;w/=n
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def m2q(m):
    t=np.trace(m)
    if t>0: s=(t+1)**.5*2; q=[(m[2,1]-m[1,2])/s,(m[0,2]-m[2,0])/s,(m[1,0]-m[0,1])/s,s/4]
    else:
        i=int(np.argmax(np.diag(m))); j=(i+1)%3;k=(i+2)%3; s=(1+m[i,i]-m[j,j]-m[k,k])**.5*2; q=[0]*4; q[i]=s/4;q[3]=(m[k,j]-m[j,k])/s;q[j]=(m[j,i]+m[i,j])/s;q[k]=(m[k,i]+m[i,k])/s
    return np.array(q)/np.linalg.norm(q)
R=json.load(open('/root/work/tools/ual_rest.json'))['nodes']; IDX={n['name']:i for i,n in enumerate(R)}
def ual_global():
    G={};Pz={}
    def go(i):
        if i in G: return
        p=R[i]['p']; m=q2m(R[i]['r']); t=np.array(R[i]['t'])
        if p>=0: go(p); G[i]=G[p]@m; Pz[i]=Pz[p]+G[p]@t
        else: G[i]=m;Pz[i]=t
    for i in range(len(R)): go(i)
    return {n:G[IDX[n]] for n in mh.BONES},{n:Pz[IDX[n]] for n in mh.BONES}
def parent(b): return R[R[IDX[b]]['p']]['name']
def minrot(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b); v=np.cross(a,b);c=a@b
    if c<-.9999: return np.diag([-1,-1,1.])
    K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def frame(d,n):
    d=d/np.linalg.norm(d); n=n-d*(n@d); n/=np.linalg.norm(n); return np.stack([d,n,np.cross(d,n)],1)
def bind(H):
    """H: bone heads (metres, Y up). returns rest global rotation per bone in A-pose"""
    G,Pu=ual_global(); A={}
    child={'neck':'head'}
    for s in 'LR': child.update({f'shoulder.{s}':f'upper_arm.{s}',f'upper_arm.{s}':f'forearm.{s}',f'forearm.{s}':f'hand.{s}',f'thigh.{s}':f'shin.{s}',f'shin.{s}':f'foot.{s}'})
    for f in ['thumb','f_index','f_middle','f_ring','f_pinky']:
        for s in 'LR':
            for k in (1,2): child[f'{f}.0{k}.{s}']=f'{f}.0{k+1}.{s}'
    Rb={'root':np.eye(3)}
    for n in mh.BONES:
        p=parent(n); Rp=Rb.get(p,np.eye(3))
        if n in ('hips','spine.001','spine.002','spine.003','neck','head'): Rb[n]=np.eye(3)
        elif n[:4]=='hand':
            s=n[-1]; f=lambda X:frame(X[f'f_middle.01.{s}']-X[n],np.cross(X[f'f_index.01.{s}']-X[n],X[f'f_pinky.01.{s}']-X[n])); Rb[n]=f(H)@f(Pu).T
        elif n[:4]=='foot':
            s=n[-1]; f=lambda X:frame((X[f'toe.{s}']-X[n])*np.array([1,0,1]),np.array([0,1.,0])); Rb[n]=f(H)@f(Pu).T
        elif n[:3]=='toe' or n[-4:-2]=='03': Rb[n]=Rp
        else:
            du=Rp@(Pu[child[n]]-Pu[n]); Rb[n]=minrot(du,H[child[n]]-H[n])@Rp
        A[n]=Rb[n]@G[n]
    return A
