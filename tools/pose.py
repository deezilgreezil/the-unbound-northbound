"""Pose authoring on the shared skeleton: library poses + two-bone IK + keyed blending."""
import numpy as np,math,rig,mh,ual
from anims import norm_clip,qmul,HIPH
G0,P0=rig.ual_global(); BONES=mh.BONES; PAR={b:rig.parent(b) for b in BONES}
REST={b:np.array(rig.R[rig.IDX[b]]['t']) for b in BONES}
Rr=rig.q2m(np.array(rig.R[rig.IDX['root']]['r'])); hiprest=Rr@REST['hips']
_c={}
def lib(name):
    if name not in _c: _c[name]=norm_clip(ual.clip(name))
    return _c[name]
class Pose:
    def __init__(s,src='Idle_Loop',t=0):
        c=lib(src); i=min(c['n']-1,int(round(t*c['fps']))); s.L={b:rig.q2m(c['rot'][b][i]) for b in BONES}; s.h=c['hip'][i]*HIPH+hiprest
    def copy(s): p=Pose.__new__(Pose); p.L={k:v.copy() for k,v in s.L.items()}; p.h=s.h.copy(); return p
    def fk(s):
        G={};P={}
        for b in BONES:
            pr=PAR[b]
            if pr=='root': G[b]=s.L[b]; P[b]=s.h
            else: G[b]=G[pr]@s.L[b]; P[b]=P[pr]+G[pr]@REST[b]
        s.G,s.P=G,P; return s
    def setG(s,b,R): s.fk(); pr=PAR[b]; s.L[b]=(np.eye(3) if pr=='root' else s.G[pr]).T@R; return s
    def turn(s,b,p=0,y=0,r=0):
        """rotate bone in character space (deg): pitch fwd, yaw left, roll right"""
        s.fk(); return s.setG(b,rot(p,y,r)@s.G[b])
    def spine(s,p=0,y=0,r=0):
        for b in ('spine.001','spine.002','spine.003'): s.turn(b,p/3,y/3,r/3)
        return s
    def hips(s,x=0,y=0,z=0,p=0,yw=0,r=0,abs_=False):
        """move hips keeping the feet where they are"""
        s.fk(); f={k:(s.P[f'foot.{k}'].copy(),s.G[f'foot.{k}'].copy()) for k in 'LR'}; s.h=s.h+np.array([x,y,z]); s.L['hips']=rot(p,yw,r)@s.L['hips']; 
        for k in 'LR': s.foot(k,*f[k])
        return s
    def _ik(s,a,b,c,tgt,hint):
        s.fk(); A,B,C=s.P[a],s.P[b],s.P[c]; l1=np.linalg.norm(B-A);l2=np.linalg.norm(C-B); v=np.asarray(tgt,float)-A; L=np.linalg.norm(v); L_=min(max(L,abs(l1-l2)+.01),(l1+l2)*.998); d=v/L
        h=np.asarray(hint,float); h=h-d*(h@d); h/=np.linalg.norm(h)+1e-9; ca=(l1*l1+L_*L_-l2*l2)/(2*l1*L_); K=A+d*l1*ca+h*l1*math.sqrt(max(0,1-ca*ca)); E=A+d*L_
        s.setG(a,rig.minrot(B-A,K-A)@s.G[a]); s.fk(); s.setG(b,rig.minrot(s.P[c]-s.P[b],E-s.P[b])@s.G[b]); return s
    def foot(s,k,pos,R=None,knee=None):
        s.fk(); kn=s.P[f'shin.{k}']-(s.P[f'thigh.{k}']+s.P[f'foot.{k}'])/2; kn=kn/ (np.linalg.norm(kn)+1e-6)+np.array([0,0,.25]); s._ik(f'thigh.{k}',f'shin.{k}',f'foot.{k}',pos,kn if knee is None else knee)
        if R is not None: s.setG(f'foot.{k}',R)
        return s
    def feet(s,L=None,R=None):
        """(x,z,yaw deg,lift,pitch) on the floor"""
        for k,v in(('L',L),('R',R)):
            if v is None: continue
            v=tuple(v)+(0,)*(5-len(v)); Rf=rot(v[4],v[2],0)@FLAT[k]; s.foot(k,np.array([v[0],ANK+v[3],v[1]]),Rf,knee=np.array([math.sin(math.radians(v[2])),.0,math.cos(math.radians(v[2]))])); s.fk(); s.setG(f'toe.{k}',rot(min(0,-v[4]*.6),v[2],0)@TOE[k])
        return s
    def hand(s,k,pos,hd=None,fd=None,elbow=None):
        """pos wrist; hd: direction the grip axis points (thumb side/weapon up); fd: finger/knuckle direction"""
        e=np.array([.5 if k=='L' else -.5,-.8,-.3]) if elbow is None else np.asarray(elbow,float); s._ik(f'upper_arm.{k}',f'forearm.{k}',f'hand.{k}',pos,e)
        if hd is not None:
            s.fk(); hd=np.asarray(hd,float);hd/=np.linalg.norm(hd); fd=(s.P[f'hand.{k}']-s.P[f'forearm.{k}']) if fd is None else np.asarray(fd,float); W=np.stack([hd,*_orth(hd,fd)],1); s.setG(f'hand.{k}',W@HANDF[k].T)
            # untwist the forearm half way
        return s
    def fingers(s,k,src,t=0):
        q=Pose(src,t)
        if k=='L' and src=='Sword_Idle':   # fist: mirror the right hand's grip
            for b in BONES:
                if b.endswith('.L') and (b[:2]=='f_' or b[:5]=='thumb'): r=rig.m2q(q.L[b[:-1]+'R']); s.L[b]=rig.q2m(np.array([r[0],-r[1],-r[2],r[3]]))
            return s
        for b in BONES:
            if b.endswith('.'+k) and (b[:2]=='f_' or b[:5]=='thumb'): s.L[b]=q.L[b]
        return s
    def arms_from(s,q,ks='LR'):
        for b in BONES:
            if b[-1] in ks and b.split('.')[0] in('shoulder','upper_arm','forearm','hand','thumb','f_index','f_middle','f_ring','f_pinky'): s.L[b]=q.L[b].copy()
        return s
def _orth(h,f): f=f-h*(f@h); f=f/np.linalg.norm(f); return f,np.cross(h,f)
def rot(p=0,y=0,r=0):
    p,y,r=[math.radians(a) for a in(p,y,r)]; cx,sx=math.cos(p),math.sin(p);cy,sy=math.cos(y),math.sin(y);cz,sz=math.cos(-r),math.sin(-r)
    return np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
_i=Pose('Idle_Loop',0).fk(); ANK=min(_i.P['foot.L'][1],_i.P['foot.R'][1])
def _flat(k):
    """foot rotation with the sole flat and pointing +z"""
    G=G0[f'foot.{k}']; P=P0; d=(P[f'toe.{k}']-P[f'foot.{k}']); yaw=math.atan2(d[0],d[2]); return rot(0,-math.degrees(yaw),0)@G, rot(0,-math.degrees(yaw),0)@G0[f'toe.{k}']
FLAT={};TOE={}
for k in 'LR': FLAT[k],TOE[k]=_flat(k)
# grip axis in hand-bone space from the fist: pinky knuckle -> index knuckle
HANDF={}
for k in 'LR':
    a=REST[f'f_pinky.01.{k}'];b=REST[f'f_index.01.{k}']; h=(b-a);h/=np.linalg.norm(h); HANDF[k]=np.stack([h,*_orth(h,np.array([0,1.,0]))],1)
def build(name,keys,fps=30,loop=False,ease=None):
    """keys: [(time,Pose,ease)] ease: 's' smooth, 'l' linear, 'i' accelerate, 'o' decelerate"""
    T=keys[-1][0]; n=int(round(T*fps))+1; rot={b:[] for b in BONES}; hip=[]
    Q=[({b:rig.m2q(k[1].L[b]) for b in BONES},k[1].h) for k in keys]
    for i in range(n):
        t=i/fps; j=0
        while j<len(keys)-2 and t>=keys[j+1][0]-1e-9: j+=1
        a,b=keys[j],keys[j+1]; u=min(1,max(0,(t-a[0])/(b[0]-a[0]))); e=b[2] if len(b)>2 else 's'; u={'s':u*u*(3-2*u),'l':u,'i':u*u,'o':1-(1-u)**2,'I':u**3}[e]
        for bn in BONES:
            x,y=Q[j][0][bn],Q[j+1][0][bn]; y=-y if x@y<0 else y; d=min(1,x@y); 
            if d>.9995: q=x+(y-x)*u
            else: th=math.acos(d); q=(math.sin((1-u)*th)*x+math.sin(u*th)*y)/math.sin(th)
            rot[bn].append(q/np.linalg.norm(q))
        hip.append(((1-u)*Q[j][1]+u*Q[j+1][1]-hiprest)/HIPH)
    return dict(name=name,dur=T,n=n,fps=fps,rot={b:np.array(v) for b,v in rot.items()},hip=np.array(hip))
