"""Hair for everybody: tight coils, locs and twists, cornrows, puffs and buns, combed and lank hair in separate locks, beards with some body.
All of it is one material, painted by head3.hair_tex: four strips, light on the first quarter, dark at the root."""
import head3; from head3 import *
from head3 import _shell
def frame(c):
    f=c.face;w=c.wrap; return f,w,f.k,bvh(c.body)
def ribbon(paths,rads,ns=4,flat=.45,lit=0,up=None,twist=0.,vend=.97):
    """tapered solid locks along each path. paths: list of (m,3); rads: list of (m,)"""
    V=[];N=[];U=[];T=[];base=0; r=np.random.default_rng(3)
    for n_,(P,R) in enumerate(zip(paths,rads)):
        P=np.asarray(P,float);m=len(P); t=np.gradient(P,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]+1e-9; ou=up[n_] if up is not None else np.tile([0,0,1.],(m,1)); s=r.integers(0,4); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; L/=L[-1]
        for j in range(m):
            o=ou[j]-t[j]*(ou[j]@t[j]); o/=np.linalg.norm(o)+1e-9; a1=np.cross(t[j],o)
            for k in range(ns+1):
                a=2*math.pi*k/ns+twist*j; q=a1*math.cos(a)+o*math.sin(a)*flat; V.append(P[j]+q*R[j]); no=a1*math.cos(a)*.7+o*(math.sin(a)*.6+.75); N.append(no/np.linalg.norm(no)); U.append(((s+.04+.92*(k/ns))/4,1-(.02+vend*L[j]*.96)))
        for j in range(m-1):
            for k in range(ns): x=base+j*(ns+1)+k; T+=[(x,x+1,x+ns+2),(x,x+ns+2,x+ns+1)]
        base+=m*(ns+1)
    V=np.array(V);N=np.array(N);T=np.array(T); fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); 
    # each face looks away from the middle of its own lock
    cen=[];
    for P in paths: cen+=[P[j] for j in range(len(P)) for _ in range(ns+1)]
    cen=np.array(cen); bad=((V[T].mean(1)-cen[T].mean(1))*fn).sum(1)<0; T[bad]=T[bad][:,::-1]; A=np.linalg.norm(fn,axis=1); T=T[A>1e-10]; return prim(V,N,np.array(U),T)
def prim(V,N,U,T): return dict(mat='hair_t',P=V,N=N,uv=U,T=T,W=np.tile(np.eye(len(mh.BONES))[BI['head']],(len(V),1)),morphs=[])
def cap(c,poly,h=.004,edge=9.,tris=900,uv=(.20,.97),lo=-200,hi=300,bump=0.):
    f,w,k,_=frame(c); d=hairmask(c,w,poly); zz=(c.P[:13380][:,2]-f.cz)*1000; d=np.where((zz<hi),d,-50); v,F=_shell(c,d,lambda P,dd:.0006+h*pt.smoothstep(0,edge,dd)); o=solid('cap',v,F,.0042,3); n=sum(len(p.vertices)-2 for p in o.data.polygons); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,tris/max(1,n)); bl.apply(o); cv=bl.co(o); cn=bl.normals(o); T=[t for p in o.data.polygons for t in skinp.tris_of(list(p.vertices))]; bpy.data.objects.remove(o); return prim(cv,cn,np.tile([uv],(len(cv),1)).astype(float),np.array(T))
def roots(c,poly,gap,zmin=-200,zmax=400,inset=1.,seed=3,vary=.25,n=7000,jitter=1):
    """points spread evenly over the hair's own ground"""
    f,w,k,t=frame(c); d=hairmask(c,w,poly); P=c.P[:13380];N=bl.normals(c.body)[:13380]; F=np.array([q for i in c.bf for q in skinp.tris_of(b.F[i])]); F=F[(d[F]>inset).any(1)]; r=np.random.default_rng(seed); A=np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1); i=r.choice(len(F),n,p=A/A.sum()); u=r.random((n,2)); u=np.where(u.sum(1,keepdims=True)>1,1-u,u); B=np.c_[1-u.sum(1),u]; Q=(P[F[i]]*B[...,None]).sum(1); Nq=(N[F[i]]*B[...,None]).sum(1); Nq/=np.linalg.norm(Nq,axis=1)[:,None]; z=(Q[:,2]-f.cz)*1000; ok=(z>zmin)&(z<zmax)&((d[F[i]]*B).sum(1)>inset); 
    e=k['ear']; ok&=~((np.abs(Q[:,0])>k['w']*.84)&(np.hypot((Q[:,1]-e[1]),(Q[:,2]-e[2]))<.030)); Q,Nq=Q[ok],Nq[ok]; g=gap*np.clip(1+r.normal(size=len(Q))*vary,.65,1.5); pick=[]
    for q in range(len(Q)):
        if not pick or (np.linalg.norm(Q[pick]-Q[q],axis=1)>(g[q]+g[pick])/2).all(): pick.append(q)
    return Q[pick],Nq[pick],r
def coil(c,poly,**st):
    """head3's coils, with its own cap"""
    s=dict(hzmin=st.pop('zmin',-60)); s.update(st); return coils(c,lambda k:poly,s)
def over(t,p,h):
    """the point h above the skin nearest to p"""
    q=t.find_nearest(Vector(p)); return np.array(q[0])+np.array(q[1])*h,np.array(q[1])
def lay(c,poly,flow,gap=.013,ln=.075,h=(.003,.009),rad=.0085,steps=6,seed=2,zmin=-200,zmax=400,drop=0.,free=.0,wave=0.,ns=4,flat=.42,vary=.25,tip=.10,prof=None,inset=1.,lift=0.,fork=0):
    """straight or waving hair in separate locks: each starts at the scalp and follows flow(p) over it; past `free` of its length it hangs by itself"""
    f,w,k,t=frame(c); Q,N,r=roots(c,poly,gap,zmin,zmax,inset,seed,vary); A=[];B=[];C=[]; o0=np.array([0,w.cy,f.cz])
    for q,n in zip(Q,N):
        L=ln((q-o0)*1000) if callable(ln) else ln; L*=r.uniform(.78,1.2); m=steps; s=L/(m-1); p=q.copy(); nn=n; P=[q-n*.002];O=[n]; ph=r.uniform(0,6.28); hh=r.uniform(*h); v=None
        for j in range(1,m):
            u=j/(m-1); d=np.array(flow((p-o0)*1000),float); d-=nn*(d@nn)*(1 if u<=1-free else 0); d/=np.linalg.norm(d)+1e-9; v=d if v is None else (v*.45+d*.55); v/=np.linalg.norm(v)+1e-9; sd=np.cross(nn,v)
            p=p+v*s+sd*(wave*math.sin(ph+u*7.))*s+np.array([0,0,-drop])*s*u
            hx=hh*(math.sin(math.pi*min(1,u*1.05))**.6+.25)+lift*u; 
            if u<=1-free: p2,nn=over(t,p,hx); p=p2-nn*hx; P.append(p2)
            else:
                p2,n2=over(t,p,hx); g=(p-p2)@n2; pp=p if g>0 else p2; P.append(pp); p=pp; nn=n2
            O.append(nn)
        pr=np.interp(np.linspace(0,1,m),*np.array(prof if prof is not None else [(0,.55),(.25,1.),(.6,.95),(.85,.6),(1,tip)]).T); A.append(np.array(P));B.append(pr*rad*r.uniform(.75,1.25));C.append(np.array(O))
    return ribbon(A,B,ns,flat,up=C)
def ropes(c,poly,flow,gap=.016,ln=.07,r0=.0055,seed=2,steps=7,zmin=-200,zmax=400,free=.6,drop=.6,h=.006,ns=6,vary=.2,knots=5,inset=2.,wave=.1,lead=0.):
    """locs and twists: round, each with its own small swellings, leaving the scalp and hanging"""
    f,w,k,t=frame(c); Q,N,r=roots(c,poly,gap,zmin,zmax,inset,seed,vary); A=[];B=[];C=[]; o0=np.array([0,w.cy,f.cz])
    for q,n in zip(Q,N):
        L=ln((q-o0)*1000) if callable(ln) else ln; L*=r.uniform(.8,1.18); m=steps*2-1; s=L/(m-1); p=q.copy();P=[q-n*.003];O=[n];v=n*.7+np.array(flow((q-o0)*1000))*.5; nn=n; ph=r.uniform(0,6.28)
        for j in range(1,m):
            u=j/(m-1); d=np.array(flow((p-o0)*1000),float)+np.array([0,0,-drop])*pt.smoothstep(.1,.6,u)*2; v=v*.62+d*.38+np.cross(nn,v)*wave*math.sin(ph+u*6); v/=np.linalg.norm(v)+1e-9; p=p+v*s; p2,n2=over(t,p,h+r0); g=(p-p2)@n2; p=p if g>0 else p2; nn=n2; P.append(p);O.append(n2)
        u=np.linspace(0,1,m); R=r0*r.uniform(.8,1.2)*np.interp(u,[0,.1,.85,1],[.7,1,.95,.35])*(1+.13*np.sin(u*math.pi*2*knots+ph)); A.append(np.array(P));B.append(R);C.append(np.array(O))
    return ribbon(A,B,ns,1.,up=C)
def tufts_on(P,N,ln,rad,seed=1,ns=4,bend=(0,0,0),prof=((0,.75),(.3,1.05),(.62,.80),(1,.06)),vary=.25,spread=.35):
    """coils set on any ground: a puff, a bun, a beard"""
    r=np.random.default_rng(seed); A=[];B=[];C=[]; pr=np.array(prof)
    for p,n in zip(P,N):
        n=n/np.linalg.norm(n); d=n+r.normal(size=3)*spread+np.array(bend); d/=np.linalg.norm(d); L=ln*r.uniform(1-vary,1+vary); sd=np.cross(d,r.normal(size=3)); sd/=np.linalg.norm(sd)+1e-9; A.append(np.array([p-n*ln*.18+d*L*u+sd*L*.22*u*u for u in pr[:,0]]));B.append(pr[:,1]*rad*r.uniform(.8,1.2)); C.append(np.tile(np.cross(d,sd)+n*.3,(len(pr),1)))
    return ribbon(A,B,ns,.8,up=C)
def ball(ce,rx,ry=None,rz=None,n=60,ln=.012,rad=.0075,seed=1,ns=4,**k):
    """a puff or a bun: a dark core, coils all over it"""
    ry=ry or rx;rz=rz or rx; i=np.arange(n)+.5; ph=np.arccos(1-2*i/n);th=math.pi*(1+5**.5)*i; N=np.c_[np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)]; R=np.array([rx,ry,rz]); P=np.array(ce)+N*R; o=[tufts_on(P,N,ln,rad,seed,ns,**k)]; bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=7,radius=1,location=(0,0,0)); s=bpy.context.object; v=bl.co(s)*R*1.0+np.array(ce); T=np.array([t for p in s.data.polygons for t in skinp.tris_of(list(p.vertices))]); nn=(v-np.array(ce))/R; nn/=np.linalg.norm(nn,axis=1)[:,None]; bpy.data.objects.remove(s); return o+[prim(v,nn,np.tile([[.20,.97]],(len(v),1)).astype(float),T)]
def beardground(c,s0,s1,z0,z1,gap,seed=1,n=5000,mp=None):
    """points on the jaw inside a stretch of the wrap: s mm round, z mm down (old measure if mp)"""
    f,w,k,t=frame(c); P=c.P[:13380];N=bl.normals(c.body)[:13380]; F=np.array([q for i in c.bf for q in skinp.tris_of(b.F[i])]); F=F[(W[:13380,BI['head']][F]>.4).all(1)]; r=np.random.default_rng(seed); A=np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1); i=r.choice(len(F),n*4,p=A/A.sum()); u=r.random((n*4,2)); u=np.where(u.sum(1,keepdims=True)>1,1-u,u); B=np.c_[1-u.sum(1),u]; Q=(P[F[i]]*B[...,None]).sum(1); Nq=(N[F[i]]*B[...,None]).sum(1); s_,z=w.sz(Q); z=mp.iy(z) if mp is not None else z; ok=(s_>s0)&(s_<s1)&(z>(z0(s_) if callable(z0) else z0))&(z<(z1(s_) if callable(z1) else z1)); vis=np.array([ (lambda h:h[0] is None or (h[0]-Vector(q)).length<.004)(t.ray_cast(Vector(q+nn*.03/np.linalg.norm(nn)),Vector(-nn),.05)) for q,nn in zip(Q[ok],Nq[ok])]); Q,Nq=Q[ok][vis],Nq[ok][vis]; pick=[]
    for q in range(len(Q)):
        if not pick or (np.linalg.norm(Q[pick]-Q[q],axis=1)>gap).all(): pick.append(q)
    return Q[pick],Nq[pick]/np.linalg.norm(Nq[pick],axis=1)[:,None]
def beard(c,s1=110,z0=None,z1=135,gap=.011,ln=.022,rad=.0065,down=1.0,seed=1,ns=4,out=.35,**k):
    mp=c.F['mp']; top=lambda s_:np.interp(s_,[0,10,26,36,50,70,95,112],[97,97,80,84,90,86,62,24]) if z0 is None else z0; P,N=beardground(c,0,s1,top,z1,gap,seed,mp=mp); L=ln; n=N*out; n[:,2]-=down*.5; n[:,1]-=.10; return tufts_on(P,n,L,rad,seed,ns,spread=.18,**k)
