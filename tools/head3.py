"""Third drawing of a head: sharper shapes, a face drawn at eight points to the millimetre, hair built out of its own clumps.
build(cfg) -> pickled prims (skin, hair, eye) in the game's axes, plus three pictures: skin, hair, creases."""
import ink2; from ink2 import *
import pickle
INKC=np.array((.050,.026,.024))
class Face3(Face):
    """the same front map, measured finely where the eyes and the mouth are"""
    R=8
    def __init__(s,c):
        s.c=c; k=skinp.face_marks(c); s.k=k; s.cz=k['eye'][2]; s.W=int(240*s.R); s.H=int(300*s.R); t=bvh(c.body)
        def grid(x0,x1,z0,z1,h):
            xs=np.arange(x0,x1+h/2,h);zs=np.arange(z0,z1+h/2,h); D=np.full((len(zs),len(xs)),.3)
            for i,z in enumerate(zs):
                for j,x in enumerate(xs):
                    q=t.ray_cast(Vector((x/1000,-1,s.cz-z/1000)),Vector((0,1,0)),2)
                    if q[0] is not None and q[0].y<k['ear'][1]+.01: D[i,j]=q[0].y
            return xs,zs,D
        s.eyes=[]
        for g in ('helper-l-eye','helper-r-eye'):
            ev=np.unique(np.concatenate([b.F[i] for i in np.where(b.G==g)[0]])); Q=c.P[ev]; ce=(Q.min(0)+Q.max(0))/2; r=(Q.max(0)-Q.min(0))/2; cx,cz_=ce[0]*1000,(s.cz-ce[2])*1000
            xs,zs,D=grid(cx-26,cx+26,cz_-17,cz_+17,.25); X,Z=np.meshgrid(xs,zs); q=1-((X/1000-ce[0])/r[0])**2-((s.cz-Z/1000-ce[2])/r[2])**2; yb=ce[1]-r[1]*np.sqrt(np.clip(q,0,1)); op=(q>0)&(yb<D-.0002); l,n=ndi.label(op)
            if n>1: op=l==(1+np.argmax(ndi.sum(op,l,range(1,n+1))))
            s.eyes.append(dict(ce=ce,rr=r,xs=xs,zs=zs,open=op))
        xs,zs,D=grid(-26,26,(s.cz-k['mz'])*1000-12,(s.cz-k['mz'])*1000+12,.4); d2=ndi.gaussian_filter(D,(1.5,1.5)); g=d2-ndi.gaussian_filter1d(d2,8,axis=0); s.lip=np.array([(x,zs[int(np.argmax(g[:,j]))]) for j,x in enumerate(xs)])
        xs,zs,D=grid(-1,1,5,(s.cz-k['mz'])*1000-10,.5); s.tz=zs[int(np.argmin(D[:,len(xs)//2]))]; s.tipy=D.min(); s.lz=float(np.median(s.lip[np.abs(s.lip[:,0])<14,1]))
def lids3(e):
    m=e['open']; xs=np.where(m.any(0))[0]; X=np.linspace(xs[0],xs[-1],17).round().astype(int); up=[];lo=[]
    for x in X: z=np.where(m[:,x])[0]; up.append((e['xs'][x],e['zs'][z[0]])); lo.append((e['xs'][x],e['zs'][z[-1]]))
    up=np.array(up);lo=np.array(lo)
    for a in (up,lo): a[1:-1,1]=ndi.gaussian_filter1d(a[:,1],1.2)[1:-1]
    mid=(up[[0,-1]]+lo[[0,-1]])/2; up[[0,-1]]=mid; lo[[0,-1]]=mid
    if e['ce'][0]<0: up=up[::-1];lo=lo[::-1]
    return up,lo
class Sheet:
    """one sheet of drawing: colour laid over colour, sampled once at the end. to(x,y mm) -> pixels"""
    S=2
    def __init__(s,W,H,R,ox,oy): s.W,s.H,s.R,s.ox,s.oy=W,H,R,ox,oy; s.C=np.zeros((H,W,3),np.float32); s.A=np.zeros((H,W),np.float32)
    def mask(s,Q):
        """anti-aliased, and only as big as it needs to be"""
        q=np.asarray(Q,float); px=np.c_[(q[:,0]+s.ox)*s.R,(q[:,1]+s.oy)*s.R]; x0,y0=np.maximum(np.floor(px.min(0)).astype(int)-2,0); x1,y1=np.minimum(np.ceil(px.max(0)).astype(int)+3,(s.W,s.H))
        if x1<=x0 or y1<=y0: return None
        w,h=x1-x0,y1-y0; im=Image.new('L',(w*s.S,h*s.S),0); ImageDraw.Draw(im).polygon([((a-x0)*s.S,(b_-y0)*s.S) for a,b_ in px],fill=255); return x0,y0,np.asarray(im.resize((w,h),Image.BOX)).astype(np.float32)/255
    def lay(s,Q,col,a=1.,clip=None):
        r=s.mask(Q)
        if r is None: return
        x0,y0,m=r; h,w=m.shape; m=m*a; sl=np.s_[y0:y0+h,x0:x0+w]
        if clip is not None: m=m*clip[sl]
        s.C[sl]=s.C[sl]*(1-m[...,None])+np.array(col,np.float32)*m[...,None]; s.A[sl]=1-(1-s.A[sl])*(1-m)
    def fill(s,P,col,a=1.,curve=True,clip=None): s.lay(crom(list(P)+[P[0]],10) if curve else np.array(P,float),col,a,clip)
    def line(s,P,w,col=INKC,a=1.,clip=None,n=12,sharp=False):
        c=crom(P,n) if not sharp else np.array(P,float); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]; t/=t[-1]+1e-9; ww=np.interp(t,np.linspace(0,1,len(w)),w)/2; g=np.gradient(c,axis=0); nn=np.c_[-g[:,1],g[:,0]]/(np.linalg.norm(g,axis=1)[:,None]+1e-9); s.lay(np.vstack([c+nn*ww[:,None],(c-nn*ww[:,None])[::-1]]),col,a,clip)
    def two(s,kind,P,*a,**k):
        for Q in (P,[(-x,y) for x,y in P]): getattr(s,kind)(Q,*a,**k)
    def at(s,x,y):
        q=[np.clip((y+s.oy)*s.R-.5,0,s.H-1),np.clip((x+s.ox)*s.R-.5,0,s.W-1)]; A=ndi.map_coordinates(s.A,q,order=1); C=np.stack([ndi.map_coordinates(s.C[...,i],q,order=1) for i in range(3)],-1); return C,A
def scallop(P,amp=1.5,wl=5.,seed=0,n=10):
    """an edge made of the ends of small coils"""
    c=crom(P,24); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]; r=np.random.default_rng(seed); g=np.gradient(c,axis=0); nn=np.c_[-g[:,1],g[:,0]]/(np.linalg.norm(g,axis=1)[:,None]+1e-9); o=[];s=0
    while s<d[-1]:
        w=wl*r.uniform(.7,1.35); a=amp*r.uniform(.6,1.35)
        for t in np.linspace(0,1,n,endpoint=False):
            q=s+t*w
            if q>d[-1]: break
            p=np.array([np.interp(q,d,c[:,i]) for i in (0,1)]); m=np.array([np.interp(q,d,nn[:,i]) for i in (0,1)]); o.append(p+m*a*(np.sin(np.pi*t)**.6-.35))
        s+=w
    return np.array(o)
def headuv(uv):
    """the head's own island, given the whole sheet"""
    o=np.empty_like(uv); o[:,0]=.008+(uv[:,0]-.63)/.37*.984; o[:,1]=.008+(uv[:,1]-.145)/.690*.984; return o
def coils(c,poly,st):
    """hair as somebody would draw it: thick twisted coils, each its own shape, thrown up and out from the crown"""
    f=c.face; w=c.wrap; k=f.k; d=hairmask(c,w,poly(k)); P=c.P[:13380]; N=bl.normals(c.body)[:13380]; r=np.random.default_rng(st.get('hseed',3)); zz=(P[:,2]-f.cz)*1000; top=(k['top']-f.cz)*1000
    # points spread evenly over the scalp, not just at the mesh's own corners
    F=np.array([t for i in c.bf for t in skinp.tris_of(b.F[i])]); F=F[(d[F]>.5).any(1)]; A=np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1); i=r.choice(len(F),9000,p=A/A.sum()); u=r.random((9000,2)); u=np.where(u.sum(1,keepdims=True)>1,1-u,u); B=np.c_[1-u.sum(1),u]; Q=(P[F[i]]*B[...,None]).sum(1); Nq=(N[F[i]]*B[...,None]).sum(1); Dq=(d[F[i]]*B).sum(1); Zq=(Q[:,2]-f.cz)*1000
    e_=k['ear']; ok=(Zq>st.get('hzmin',34))&(Zq<st.get('hzmax',400))&(Dq>.4)&~((np.abs(Q[:,0])>k['w']*.84)&(np.hypot((Q[:,1]-e_[1]),(Q[:,2]-e_[2]))<.027)); Q,Nq,Dq,Zq=Q[ok],Nq[ok],Dq[ok],Zq[ok]; gap=st.get('hgap',.0092); pick=[]; T=None
    g=lambda q:gap*(1.0 if Zq[q]>62 else 1.12)
    big=np.clip(1+r.normal(size=len(Q))*st.get('hvary',.30),.62,1.55); sz=[]
    for q in range(len(Q)):
        if not pick or np.min(np.linalg.norm(Q[pick]-Q[q],axis=1)-g(q)*(big[q]+np.array(sz))/2)>0: pick.append(q); sz.append(big[q])
    crown=np.array([0,w.cy+st.get('crown',.016),k['top']-.01]); V=[];UV=[];TR=[];NO=[]; ns=st.get('hside',6); prof_=np.array(st.get('hprof',[(0,.72),(.20,1.06),(.40,.98),(.47,.76),(.62,.80),(.72,.52),(.84,.50),(1,.05)])); nr=len(prof_); base=0; Hc=np.array([0,w.cy,k['ear'][2]+.03])
    for n_,q in enumerate(pick):
        p=Q[q]; n=Nq[q]/np.linalg.norm(Nq[q]); up=pt.smoothstep(40,top-14,Zq[q]); L=st.get('hlen',.024)*(.45+.55*big[q])*(.46+.62*up)*r.uniform(.80,1.25)*(.62+.38*pt.smoothstep(0,12,Dq[q])); rh=(p-Hc)/np.linalg.norm(p-Hc)
        sw=np.array(st.get('sweep',(0,-.25,.35))); wv=np.array([math.sin(p[1]*70+p[2]*40),math.sin(p[0]*75+p[2]*55+1),math.sin(p[0]*60-p[1]*50+2)])*st.get('hflow',.26); dirn=n*.6+rh*.4+sw*(.4+.6*up)+wv+r.normal(size=3)*.17; dirn/=np.linalg.norm(dirn); side=np.cross(dirn,r.normal(size=3)); side/=np.linalg.norm(side); bend=side*r.uniform(.12,.40)+np.array([0,0,-.10])*(1-up)
        rad=st.get('hrad',.0066)*big[q]**.8*(.78+.27*up)*r.uniform(.84,1.18); t=prof_[:,0]; C_=p-n*.004+np.outer(t,dirn)*L*1.12+np.outer(t**2,bend)*L; ref=np.array([0,0,1.])*(1-abs(dirn[2]))+np.array([rh[0],rh[1],0])*abs(dirn[2])*1.2; a1=np.cross(dirn,ref); a1/=np.linalg.norm(a1)+1e-9; a2=np.cross(a1,dirn); lit=n_%4; ph=r.uniform(-.4,.4); fl=st.get('hflat',.72); skew=r.uniform(-.5,.5)
        for j in range(nr):
            for s_ in range(ns+1):
                a=2*math.pi*s_/ns+ph; o=a1*math.cos(a)+a2*math.sin(a)*fl; pv=prof_[j,1]*(1+(.16*math.cos(a+skew) if j%2 else -.10*math.cos(a+skew))); V.append(C_[j]+o*rad*pv); no=o*.9+dirn*(.30+.9*(t[j]>.9))+rh*.65; NO.append(no/np.linalg.norm(no)); UV.append(((lit+.04+.92*s_/ns)/4,1-(.02+.96*t[j])))
        m=ns+1
        for j in range(nr-1):
            for s_ in range(ns):
                x=base+j*m+s_; TR+=[(x,x+1,x+m+1)]+([(x,x+m+1,x+m)] if j<nr-2 else [(x,x+m+1,x+m)])
        base+=nr*m
    V=np.array(V);NO=np.array(NO);UV=np.array(UV);TR=np.array(TR); fn=np.cross(V[TR[:,1]]-V[TR[:,0]],V[TR[:,2]]-V[TR[:,0]]); 
    if (fn*NO[TR[:,0]]).sum(1).mean()<0: TR=TR[:,::-1]
    if st.get('nocap'): return [dict(mat='hair_t',P=V,N=NO,uv=UV,T=TR,W=np.tile(np.eye(len(mh.BONES))[BI['head']],(len(V),1)),morphs=[])]
    # what they grow out of: a dark cap, so no scalp shows between them
    v,F2=_shell(c,d,lambda P_,dd:.0008+st.get('cap',.0062)*pt.smoothstep(0,9,dd)*pt.smoothstep(st.get('hzmin',34)-6,st.get('hzmin',34)+22,(P_[:,2]-f.cz)*1000)); o=solid('cap',v,F2,.0042,3); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,900/max(1,sum(len(p.vertices)-2 for p in o.data.polygons))); bl.apply(o); cv=bl.co(o); cn=bl.normals(o); ct=[t for p in o.data.polygons for t in skinp.tris_of(list(p.vertices))]
    log('coils',len(pick),'tris',len(TR),'cap',len(ct)); wh=lambda n:np.tile(np.eye(len(mh.BONES))[BI['head']],(n,1))
    return [dict(mat='hair_t',P=V,N=NO,uv=UV,T=TR,W=wh(len(V)),morphs=[]),dict(mat='hair_t',P=cv,N=cn,uv=np.tile([[.20,.97]],(len(cv),1)),T=np.array(ct),W=wh(len(cv)),morphs=[])]
from ink2 import _shell
def hair_tex(path,H,size=(1024,512),seed=2):
    """four ways a tuft can be inked: slate where light reaches, black at the root and down the shadow side, a cut or two between"""
    W_,H_=size; R=2; r=np.random.default_rng(seed); H=np.array(H); c=lambda k:tuple(int(255*min(1,x)) for x in H*np.array(k)); pale=H.mean()>.2; MID=c((1.25,1.25,1.26) if pale else (1.55,1.55,1.6)); LT=c((1.62,1.60,1.60) if pale else (2.55,2.5,2.62)); DK=c((.70,.68,.72) if pale else (.40,.38,.42)); im=Image.new('RGB',(W_*R,H_*R),MID); D=ImageDraw.Draw(im); w=W_*R/4; h=H_*R
    def st(P,ww,col): q=crom(P,14); g=np.gradient(q,axis=0); n=np.c_[-g[:,1],g[:,0]]/(np.linalg.norm(g,axis=1)[:,None]+1e-9); t=np.linspace(0,1,len(q)); k=np.interp(t,np.linspace(0,1,len(ww)),ww)[:,None]/2; D.polygon([tuple(x) for x in np.vstack([q+n*k,(q-n*k)[::-1]])],fill=col)
    for i in range(4):
        x=lambda u:(i+u)*w; j=lambda a:r.uniform(-a,a)
        # light along the top of the tuft (u .25), wide and simple
        D.polygon([(x(.12),h*.34),(x(.20),h*(.62+j(.05))),(x(.25),h*(.92)),(x(.31),h*(.60+j(.05))),(x(.38),h*(.36)),(x(.30),h*(.43+j(.04))),(x(.24),h*(.32)),(x(.18),h*.42)],fill=LT)
        # the shadow side (u .52 to .98), its edge broken into points
        P=[(x(.50),h*.0)]; y=0.
        while y<.98: a=r.uniform(.09,.15); P+=[(x(.50+j(.02)),h*(y+a*.25)),(x(.62+j(.03)),h*(y+a*.95))]; y+=a
        P+=[(x(.72),h),(x(.80),h)]; y=.98; Q=[]
        while y>0: a=r.uniform(.09,.15); Q+=[(x(1.0+j(.01)),h*(y-a*.7)),(x(.90+j(.03)),h*(y-a*.05-a*.7))]; y-=a
        D.polygon(P+Q+[(x(1.),0)],fill=DK)
        # the root
        P=[(x(0),0)]; u=0
        while u<1: a=r.uniform(.07,.12); P+=[(x(u),h*(.17+j(.04))),(x(u+a*.5),h*(.32+j(.07)))]; u+=a
        D.polygon(P+[(x(1),h*.17),(x(1),0)],fill=DK)
        for u0 in (.06,.40): st([(x(u0),h*.30),(x(u0+.03+j(.02)),h*.5),(x(u0+j(.03)),h*(.72+j(.06)))],[13*R,9*R,1*R],DK)
    im.resize((W_,H_),Image.LANCZOS).save(path,quality=90,method=6)
def eye3(path,iris=(.30,.155,.075),white=(.955,.935,.900),ri=.150,size=512):
    """the ball of the eye, flat: white, a cool band where the lid shades it, a dark ring, two tones, one light"""
    n=size*3; y,x=np.mgrid[0:n,0:n]/n-.5; r=np.hypot(x,y); c=np.ones((n,n,3))*np.array(white); c[(y<-.070+.55*x*x)]=np.array(white)*np.array((.66,.66,.76)); m=r<ri; ir=np.array(iris); c[m]=ir*.52
    low=m&(y>-.012+.35*x*x); c[low]=ir*1.15; lo2=m&(np.hypot(x*1.0,(y-.062)*1.5)<ri*.62)&(y>.034); c[lo2]=np.minimum(ir*1.9,1); c[(r<ri+.012)&(r>ri-.020)]=(.035,.018,.018); c[r<ri*.40]=(.022,.012,.014); c[np.hypot((x+.050)*1.0,(y+.058)*.85)<.034]=(1,.99,.96); c[np.hypot(x-.058,y-.060)<.014]=(.95,.88,.78)
    im=Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)).resize((size,size),Image.LANCZOS); a=np.asarray(im).copy(); a[:20,-20:]=(214,204,180); a[:20,-36:-20]=(112,38,36); a[:20,-52:-36]=(44,14,16); Image.fromarray(a).save(path,quality=93)
def build(cfg,st,draw,size=2048,out='/root/work/head3'):
    os.makedirs(out,exist_ok=True); nm=cfg['name']; c=start(cfg); f=c.face=Face3(c); log('measured'); Wrap.R=8; w=c.wrap=Wrap(c,f); k=f.k
    # ---- the skin of the head and neck
    hw=W[:13380,BI['head']]+W[:13380,BI['neck']]; F=[];U=[]
    for i in c.bf:
        q=b.F[i];t=b.FT[i]
        for j in range(1,len(q)-1): F.append((q[0],q[j],q[j+1]));U.append((t[0],t[j],t[j+1]))
    F=np.array(F);U=np.array(U); cx=b.T[U].mean(1); isl=(cx[:,0]>.62)&(cx[:,1]>.14)&(cx[:,1]<.84); cen=c.P[F].mean(1); own=(hw[F].min(1)>.35)&(Wg('shoulder.L','shoulder.R','upper_arm.L','upper_arm.R')[F].mean(1)<.35); throat=own&~isl&(cx[:,1]>.86)&(cx[:,0]<.62)&(cen[:,2]<k['chinz']+.075); hd=(own&isl)|throat; F,U,thr,cen=F[hd],U[hd],throat[hd],cen[hd]
    # the throat lies elsewhere on the old map: it needs only two plain paints, shadow under the jaw and skin below
    uvv=headuv(b.T[U.ravel()]); uvv[np.repeat(thr,3)]=np.where(((cen[thr][:,2]>k['chinz']-.018)&(cen[thr][:,1]<k['ear'][1]+.012))[:,None],(.004,.004),(.012,.004)).repeat(3,0); key=np.c_[F.ravel(),np.round(uvv*65536)]; _,ui,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); vi=F.ravel()[ui]; pos=c.P[vi]; nor=bl.normals(c.body)[vi]; uv=uvv[ui]; tri=inv.ravel().reshape(-1,3)
    img,mask=pt.raster(uv,tri[~thr],np.c_[pos,nor],size); log('raster',mask.mean().round(3)); Pm,Nm=img[mask][:,:3],img[mask][:,3:6]
    front=Sheet(f.W,f.H,f.R,120,120); wrap=Sheet(w.W,w.H,w.R,0,165); ear=Sheet(70*12,90*12,12,35,45); crease=Sheet(f.W,f.H,f.R,120,120); draw(c,f,w,dict(front=front,wrap=wrap,ear=ear,crease=crease),st); log('drawn')
    col=np.ones_like(Pm)*np.array(st['tone']); s_,z_=w.sz(Pm); x=Pm[:,0]*1000; z=(f.cz-Pm[:,2])*1000; e=k['ear']; ex=(Pm[:,1]-e[1])*1000; isear=(np.abs(Pm[:,0])>k['w']*.86)&(((ex-3)/26)**2+((Pm[:,2]-e[2])*1000/37)**2<1); fr=(Nm[:,1]<.12)&(Pm[:,1]<e[1]-.006)&~isear
    # what was drawn from the side fades out before it turns the corner of the face
    for sh,xx,zz,m in ((wrap,s_,z_,~isear),(front,x,z,fr),(ear,ex*np.sign(1.),(e[2]-Pm[:,2])*1000,isear)):
        C_,A=sh.at(xx,zz); col=col*(1-(A*m)[:,None])+C_*m[:,None]
    I=np.zeros((size,size,3),np.float32); I[mask]=col; I=pt.dilate(I,mask); q_=size//256; I[-2*q_:,:2*q_]=np.array(st['tone'])*np.array((.60,.49,.49)); I[-2*q_:,2*q_:4*q_]=st['tone']; Image.fromarray((np.clip(I,0,1)*255+.5).astype(np.uint8)).save(f'{out}/{nm}_s_d.webp',quality=92,method=6)
    C_,A=crease.at(x,z); X=np.zeros((size,size,3),np.float32); X[mask]=C_*fr[:,None]; Image.fromarray((np.clip(X,0,1)*255).astype(np.uint8)).resize((size//2,size//2),Image.BOX).save(f'{out}/{nm}_x_d.webp',quality=88,method=6)
    mo=[]; e_='expression/units/african/'
    for nmn,ts in st.get('morphs',dict(blink=[('eye-left-closure',1),('eye-right-closure',1)],mouth=[('mouth-open',.8)],strain=[('eyebrows-left-down',1.35),('eyebrows-right-down',1.35),('mouth-retraction',.5),('nose-compression',.6)],fear=[('eyebrows-left-inner-up',1),('eyebrows-right-inner-up',1),('eye-left-opened-up',.8),('eye-right-opened-up',.8)],warm=[('eyebrows-left-inner-up',1.25),('eyebrows-right-inner-up',1.25),('eyebrows-left-up',.7),('eyebrows-right-up',.7),('mouth-corner-puller',.6)])).items(): mo.append((nmn,sum(bl.toB(mh.target_delta(e_+t)*q) for t,q in ts)))
    prims=[dict(mat='skin',P=pos,N=headnormals(c)(pos,nor),uv=uv,T=tri,W=W[vi],morphs=[(n,D[vi]) for n,D in mo])]
    wh=lambda n:np.tile(np.eye(len(mh.BONES))[BI['head']],(n,1))
    for g in ('helper-l-eye','helper-r-eye'):
        ev=np.unique(np.concatenate([b.F[i] for i in np.where(b.G==g)[0]])); Q=c.P[ev]; q=skinp.eyeball((Q.min(0)+Q.max(0))/2,(Q.max(0)-Q.min(0)).max()/2*.985,nr=10,ns=24); prims.append(dict(mat='eye',P=q['pos'],N=q['nor'],uv=q['uv'],T=q['tri'],W=wh(len(q['pos'])),morphs=[]))
    # the inside of the mouth, drawn plain: dark, one clean row of teeth above and one below, a tongue
    t=bvh(c.body); zl=f.cz-f.lz/1000; xs=np.linspace(-.024,.024,9); yl=np.array([t.ray_cast(Vector((x,-1,zl+dz)),Vector((0,1,0)),2)[0].y for x in xs for dz in (.004,-.006)]).reshape(9,2).min(1); yl=np.polyval(np.polyfit(xs,yl,2),xs); low=np.where((np.abs(c.P[:13380,0])<.012)&(c.P[:13380,2]<zl-.004)&(c.P[:13380,2]>zl-.012)&(c.P[:13380,1]<yl[4]+.012))[0]; dm=dict(mo)
    def sheet_(z0,z1,back,wide,uvx,jaw,arch=0.):
        X=xs*wide; Q=[];n=len(X); f_=np.linspace(-1,1,n)
        for zz in (z0,z1):
            for i in range(n): Q.append((X[i],yl[i]+back,zl+zz+arch*(1-f_[i]**2)*(1 if zz==z1 else 0)))
        T_=[]; 
        for i in range(n-1): T_+=[(i,n+i,n+i+1),(i,n+i+1,i+1)]
        Q=np.array(Q); T_=np.array(T_); fn=np.cross(Q[T_[0,1]]-Q[T_[0,0]],Q[T_[0,2]]-Q[T_[0,0]]); T_=T_ if fn[1]<0 else T_[:,::-1]
        prims.append(dict(mat='eye',P=Q,N=np.tile([[0,-1.,0]],(len(Q),1)),uv=np.tile([[uvx,.985]],(len(Q),1)).astype(float),T=T_,W=wh(len(Q)),morphs=[(k_,np.outer(np.r_[np.full(n,jaw[0]),np.full(n,jaw[1])],D[low].mean(0))) for k_,D in mo]))
    sheet_(.014,-.016,.017,1.12,.915,(0,1)); sheet_(.012,-.0010,.0080,.96,.985,(0,.24),.0006); sheet_(-.018,-.0062,.0090,.84,.985,(1,1)); sheet_(-.020,-.0085,.0125,.74,.945,(1,.92),.0060)
    if st.get('coils',1): prims+=coils(c,st['hairpoly'],st)
    if st.get('more'): prims+=st['more'](c,st)
    hair_tex(f'{out}/{nm}_h_d.webp',st['hair']); eye3(f'{out}/{nm}_eye.webp',**st.get('eye',{}))
    Y=lambda P:np.c_[P[:,0],P[:,2],-P[:,1]]
    for p in prims: p['P']=Y(p['P'])-np.array([0,c.fl,0]); p['N']=Y(p['N']); p['morphs']=[(n,Y(D)) for n,D in p['morphs']]
    H={n:np.array([v[0]*.1,v[1]*.1-c.fl,v[2]*.1]) for n,v in c.H.items()}; pickle.dump(dict(prims=prims,H=H,fl=c.fl),open(f'{out}/{nm}.pkl','wb')); log('head',{p['mat']+str(i):len(p['T']) for i,p in enumerate(prims)}); return c,f,prims
