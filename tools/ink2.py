"""Second drawing of the cast, toward the look asked for: clean even line, two flat tones, a shaped hairline and beard, gloves and apron."""
import ink; from ink import *; from parts import *
LN=np.array((.055,.030,.026))     # the ink on skin: near black, a little warm
def headnormals(c,amt=.80):
    """the head shades as one simple form, so the edge of shadow is one clean curve"""
    k=skinp.face_marks(c); ce=np.array([0,(k['mf']+k['back'])/2+.004,k['eye'][2]-.008]); 
    def fn(P,N):
        d=(P-ce)/np.array([.080,.112,.128]); d[:,2]*=.55; d/=np.linalg.norm(d,axis=1)[:,None]+1e-9; w=np.clip((P[:,2]-k['chinz']-.004)/.02,0,1)*amt; ear=(np.abs(P[:,0])>k['w']*.86)&(np.abs(P[:,1]-k['ear'][1])<.03)&(P[:,2]<k['ear'][2]+.04)&(P[:,2]>k['ear'][2]-.045); w=np.where(ear,.5,w)
        # neck: a plain column
        q=P-np.array([0,(k['ear'][1])+.006,0]); q[:,2]=0; q/=np.linalg.norm(q,axis=1)[:,None]+1e-9; nk=np.clip((k['chinz']-.006-P[:,2])/.02,0,1)*np.clip((P[:,2]-(k['chinz']-.11))/.03,0,1)*(np.abs(P[:,0])<.085); n=N*(1-w[:,None])+d*w[:,None]; n=n*(1-.8*nk[:,None])+q*.8*nk[:,None]; return n/(np.linalg.norm(n,axis=1)[:,None]+1e-9)
    return fn
def eyes_of(c): return []
class Wrap:
    """drawing round the head: mm round from the middle of the face, mm down from the eyes; both sides alike"""
    R=4
    def __init__(s,c,f): s.k=f.k; s.cy=(s.k['mf']+s.k['back'])/2+.004; s.W=int(262*s.R); s.H=int(330*s.R); s.cz=f.cz
    def sz(s,P): return 82*np.arctan2(np.abs(P[...,0]),-(P[...,1]-s.cy)),(s.cz-P[...,2])*1000
    def mask(s,poly,curve=True):
        Q=crom(list(poly)+[poly[0]]) if curve else np.array(poly,float); im=Image.new('L',(s.W,s.H),0); ImageDraw.Draw(im).polygon([((x)*s.R,(y+165)*s.R) for x,y in Q],fill=255); return np.asarray(im).astype(np.float32)/255
    def at(s,m,P): a,z=s.sz(P); return ndi.map_coordinates(m,[np.clip((z+165)*s.R,0,s.H-1),np.clip(a*s.R,0,s.W-1)],order=1)
    def line(s,pts,w):
        c=crom(pts); t=np.linspace(0,1,len(c)); ww=np.interp(t,np.linspace(0,1,len(w)),w)/2; g=np.gradient(c,axis=0); n=np.c_[-g[:,1],g[:,0]]/(np.linalg.norm(g,axis=1)[:,None]+1e-9); return s.mask(np.vstack([c+n*ww[:,None],(c-n*ww[:,None])[::-1]]),False)
def draw2(f,st):
    p=Pen(f); k=st; S=np.array(st['tone']); D=S*np.array(k.get('shmul',(.70,.62,.62))); H=np.array(st['hair']); L=[lids(f,e) for e in f.eyes]; side=[1 if e['ce'][0]>0 else -1 for e in f.eyes]; up,lo=L[side.index(1)]
    ic=up[0];oc=up[-1];top=up[:,1].min(); tz=f.tip[1]/f.R-120; lz=np.median([z for _,z in f.lip])/f.R-120; lipx=(f.lip[-1][0]-f.lip[0][0])/2/f.R*k.get('lipw',1.); w=k.get('line',1.); B=LN
    def two(kind,P,*a,**kw):
        for q in (P,mir(P)): getattr(p,kind)(q,*a,**kw)
    nw=k.get('nosew',16.5); nb=tz+9     # width of the nose, and where it meets the lip
    # shadow shapes, few and clean
    two('fill',[(ic[0]-9,top-9),(ic[0]+2,top-6),(ic[0]+9,top-3.5),(ic[0]+3,ic[1]-3),(ic[0]-3.5,ic[1]+1),(ic[0]-9,ic[1]+3),(ic[0]-11.5,ic[1]-5)],D,1)
    p.fill([(-7.5,ic[1]+2),(-5.5,tz-22),(-7.5,tz-9),(-nw+1,tz-3),(-nw-.5,tz+2),(-nw-1.5,tz-7),(-12.5,tz-22)],D,1)
    p.fill([(-nw+1,nb-3),(-8,nb-3.4),(0,nb-2),(8,nb-3.4),(nw-1,nb-3),(nw-5,nb+2.5),(5,nb+3.8),(0,nb+7),(-5,nb+3.8),(-nw+5,nb+2.5)],D,1)
    p.fill([(-lipx*.55,lz+10.2),(0,lz+11.8),(lipx*.55,lz+10.2),(lipx*.40,lz+14.8),(0,lz+16),(-lipx*.40,lz+14.8)],D,1)
    # lips
    li=np.array(k['lip']); hu=k.get('liph',(6.6,8.8)); s_=[(x/f.R-120,z/f.R-120) for x,z in f.lip if abs(z/f.R-120-lz)<2.0]; s_=[(x*k.get('lipw',1.),z) for x,z in s_]
    p.fill([(-lipx,lz+.4),(-lipx*.55,lz-hu[0]*.72),(-lipx*.17,lz-hu[0]),(0,lz-hu[0]*.78),(lipx*.17,lz-hu[0]),(lipx*.55,lz-hu[0]*.72),(lipx,lz+.4)]+s_[::-3],li*.74,1)
    p.fill(s_[::3]+[(lipx*.96,lz+.6),(lipx*.55,lz+hu[1]*.82),(0,lz+hu[1]),(-lipx*.55,lz+hu[1]*.82),(-lipx*.96,lz+.6)],li,1)
    p.line([(-lipx-2.6,lz+k.get('sad',2.2)),(-lipx*.82,lz+.5)]+s_[2:-2:4]+[(lipx*.82,lz+.5),(lipx+2.6,lz+k.get('sad',2.2))],[.4*w,2.0*w,1.7*w,1.9*w,1.7*w,2.0*w,.4*w],B)
    p.line([(-lipx*.55,lz+hu[1]*.95),(0,lz+hu[1]+1.0),(lipx*.55,lz+hu[1]*.95)],[.1,1.5*w,.1],B)
    p.line([(-lipx*.62,lz-hu[0]*.72),(-lipx*.17,lz-hu[0]-.3),(0,lz-hu[0]*.8),(lipx*.17,lz-hu[0]-.3),(lipx*.62,lz-hu[0]*.72)],[.1,1.0*w,.9*w,1.0*w,.1],B)
    # nose: wings, holes, tip, and one long line from the brow
    two('line',[(nw-4.2,tz-5.5),(nw-.2,tz-1),(nw+.4,tz+4),(nw-2.8,tz+7.4)],[.2,1.7*w,2.1*w,.6],B)
    two('fill',[(3.6,nb-1.0),(8,nb-3.0),(12.0,nb-1.4),(8.4,nb+.9)],B,1)
    p.line([(-4.6,nb-.4),(0,nb+1.4),(4.6,nb-.4)],[.5,1.9*w,.5],B)
    p.line([(-9.0,top-7),(-7.4,ic[1]+4),(-6.8,tz-20),(-8.2,tz-10)],[.2,1.6*w,1.4*w,.1],B)
    # eyes: one heavy upper lid, a short fold, a light lower line
    for (u,l),sd in zip(L,side):
        o=u[-1]; lash=[tuple(u[0]+np.array((-sd*2.6,2.0)))]+[tuple(q+np.array((0,-.4))) for q in u[1:-1:2]]+[tuple(o+np.array((sd*1.0,-.6))),tuple(o+np.array((sd*5.2,.6)))]
        p.line(lash,np.array([.5,2.6,3.8,4.4,4.6,4.8,4.4,3.0,.2])*w,B)
        q=k.get('fold',5.0); p.line([(u[3][0],u[3][1]-q+.6),(u[7][0],u[7][1]-q),(o[0]+sd*2.5,o[1]-q+.8)],[.1,1.5*w,.2],B)
        p.line([tuple(l[3]+np.array((0,.7))),tuple(l[7]+np.array((0,1.0))),tuple(l[10]+np.array((0,.8))),tuple(l[-1]+np.array((sd*1.6,.6)))],[.1,1.4*w,1.9*w,.5],B)
        p.line([(l[2][0]-sd*1.,l[2][1]+4.6),(l[6][0],l[6][1]+6.8),(l[9][0],l[9][1]+6.0)],[.2,1.5*w,.1],B,k.get('bag',.9))
    # brows: long, thick, tapered, sharp at the outer end
    bt=k.get('browt',8.0); tl=k.get('browtilt',5.0); g=k.get('browgap',8.0); a0=ic[0]-6.5; a1=oc[0]+12; by=top-g
    X=lambda t:a0+(a1-a0)*t; p_=[(a0,by+tl-bt*.42),(X(.03),by+tl+bt*.40),(X(.30),by+tl*.40+bt*.34),(X(.62),by-3.2+bt*.18),(a1,by+5.0),(X(.80),by-6.0),(X(.60),by-3.0-bt*.62),(X(.28),by+tl*.35-bt*.62)]
    # straight-sided, so it stays a cut shape
    for q in (p_,mir(p_)): p.fill(np.array([*crom(q[1:5],8),*crom(q[4:]+q[:1],8)]),H,1,False)
    two('line',[(a0-.5,by+tl+bt*.1),(a0+1.5,by+tl-bt*.75)],[1.6,.2],H); two('line',[(a0+4,by+tl-bt*.2),(a0+7,by+tl-bt*.95)],[2.0,.2],H)
    if k.get('frown',1): p.line([(-5.5,by+tl-3),(-3.6,by+tl+3),(-4.6,by+tl+8)],[.1,1.6*w,.1],B); p.line([(5.0,by+tl-1),(3.6,by+tl+4)],[.1,1.4*w],B)
    # cheek, and the line from the nose
    if k.get('cheek',2.4):
        ck=(ic[1]+lz)/2; two('line',[(lipx+33,ck-6),(lipx+27,ck+4),(lipx+20,ck+13)],[.1,k.get('cheek',2.4)*w,.1],B); two('line',[(lipx+27,ck+9),(lipx+22,ck+17)],[.1,1.8*w,.1],B)
    if k.get('naso',1): two('line',[(nw+2.0,tz+2),(nw+6,nb+1),(lipx+6.5,lz-6)],[.2,1.5*w,.1],B)
    if k.get('extra'): k['extra'](p,dict(S=S,D=D,H=H,ic=ic,oc=oc,by=by,tl=tl,tz=tz,lz=lz,lipx=lipx,nw=nw,nb=nb,top=top,B=B,bz=by))
    # moustache, drawn over the lip line's ends
    if k.get('mus',1):
        h=k.get('mush',6.2); q=[(0,nb+4.2),(-7,nb+2.6),(-lipx*.72,nb+5.0),(-lipx-4.5,lz-3.5),(-lipx-10.5,lz+12),(-lipx-1.5,lz+13),(-lipx-1.5,lz-.5),(-lipx*.70,lz-hu[0]*.60-1.6),(-7,lz-hu[0]-1.4),(0,lz-hu[0]*.82-1.2)]
        for z in (q,mir(q)): p.fill(z,H,1)
    return p
def beardline(st,g):
    """the edge of the beard round the jaw, from sideburn to chin, in wrap space"""
    lx=g['lipx']; lz=g['lz']; ch=g['chin']; return st.get('beardpoly') or [(0,lz+17.5),(9,lz+15.6),(14,lz+10.5),(lx+1,lz+10),(lx+4,lz+3.5),(lx+12,lz+3.5),(58,lz+2),(76,lz-10),(90,lz-32),(97,lz-60),(101,-34),(112,-34),(114,0),(112,26),(106,lz-14),(98,lz+4),(80,lz+30),(56,lz+48),(26,ch+3),(0,ch+5)]
def skinpaint(c,st):
    f=Face(c); G={}; ex=st.get('extra')
    def grab(p,g): G.update(g); ex and ex(p,g)
    p=draw2(f,dict(st,extra=grab)); w=Wrap(c,f); k=f.k; G['chin']=(f.cz-k['chinz'])*1000; S=np.array(st['tone']); D=G['D']; H=G['H']; B=LN
    hairm=w.mask(st['hairpoly'](k)); fadeh=st.get('fade',1); bm=w.mask(beardline(st,G)) if st.get('beard',1) else None; ln=[(w.line(q,ww),a) for q,ww,a in st.get('sidelines',lambda k,g:[])(k,G)]
    def paint(c_,P,N,*_):
        col=np.ones_like(P)*S; x=(P[...,0]*1000+120)*f.R; z=(120-(P[...,2]-f.cz)*1000)*f.R; face=(N[...,1]<.15)&(P[...,2]>f.cz-.15)&(P[...,1]<k['ear'][1]-.004); s_,z_=w.sz(P); hd=P[...,2]>k['chinz']-.10
        hd&=np.abs(P[...,0])<.13
        cz_=(f.cz-k['chinz'])*1000; jaw=cz_+2-np.clip((s_-34)/70,0,1)**1.3*62; nk=hd&(z_>jaw-6)&(s_<124)&(P[...,1]<k['ear'][1]+.045); col[nk&(z_<jaw+27-10*np.clip(s_/110,0,1)+4*np.sin(s_*.055+.8))]=D
        for m,cc in p.layers: a=ndi.map_coordinates(m,[np.clip(z,0,f.H-1),np.clip(x,0,f.W-1)],order=1)*face; col=col*(1-a[...,None])+cc*a[...,None]
        ear=(np.abs(P[...,0])>k['w']*.86)&hd&(((P[...,1]-k['ear'][1]-.004)/.026)**2+((P[...,2]-k['ear'][2]+.002)/.036)**2<1)
        # fade: the side of the head darkens in fine steps toward the hair
        if fadeh:
            hm=w.at(st['_fade'],P)*(~ear)*hd; st_=np.floor(hm*5+.35*np.sin(s_*2.1+z_*.7))/5; a=np.clip(st_,0,1)*.92; col=col*(1-a[...,None])+H*a[...,None]
        if bm is not None:
            jag_=1.3*np.sin(s_*2.3)+.8*np.sin(s_*5.1+1); a=np.zeros(P.shape[:-1]); zz,ss=(z_+165)*w.R,s_*w.R; a=ndi.map_coordinates(bm,[np.clip(zz+jag_*w.R*.6,0,w.H-1),np.clip(ss,0,w.W-1)],order=1)*(~ear)*hd; BT=np.array(st.get('beardtone',H)); col=col*(1-a[...,None])+BT*a[...,None]
        h=w.at(hairm,P)*(~ear)*hd; col=col*(1-h[...,None])+H*h[...,None]
        for m,cc in ln: a=w.at(m,P)*hd; col=col*(1-a[...,None])+B*a[...,None]
        if ear.any():
            eo=w.at(st['_ear'],P)*ear; col=np.where((eo>.5)[...,None],D,col); el=w.at(st['_earl'],P)*ear; col=col*(1-el[...,None])+B*el[...,None]
        return col
    e=k['ear']; es=82*math.atan2(k['w'],-(e[1]-w.cy)); ez=(f.cz-e[2])*1000
    st['_ear']=w.mask([(es-7,ez-15),(es+3,ez-20),(es+10,ez-14),(es+10,ez-2),(es+3,ez+8),(es-3,ez+14),(es-6,ez+4),(es-1,ez-4)]); st['_earl']=np.maximum(w.line([(es-9,ez-10),(es-3,ez-22),(es+8,ez-20),(es+13,ez-6),(es+7,ez+9),(es-1,ez+17)],[.3,1.8,2.0,1.8,1.4,.3]),w.line([(es-9,ez+3),(es-4,ez-1),(es-3,ez+6),(es-8,ez+9)],[.4,1.8,1.6,.3]))
    st['_fade']=st['fadefn'](w,k) if st.get('fadefn') else np.zeros((w.H,w.W),np.float32); paint.f=f; paint.w=w; paint.G=G; return paint
def painter_skin(c,st): return skinpaint(c,st)
def hairmask(c,w,poly,grow=0):
    """how far inside the hairline each point of the head lies, in mm"""
    m=w.mask(poly)>.5; d=(ndi.distance_transform_edt(m)-ndi.distance_transform_edt(~m))/w.R; P=c.P[:13380]; hd=(W[:13380,BI['head']]>.5); v=w.at(d,P); return np.where(hd,v,-50)

def _shell(c,d,out,inn=.012,thr=0.):
    F=np.array([t for i in c.bf for t in skinp.tris_of(b.F[i])]); F=F[(d[F]>thr).all(1)]; vs,inv=np.unique(F,return_inverse=True); T=inv.reshape(-1,3); P=c.P[vs];N=bl.normals(c.body)[vs]; n=len(vs); E={}
    for a in T:
        for i in range(3): E[(a[i],a[(i+1)%3])]=1
    B=[e for e in E if (e[1],e[0]) not in E]; V=np.vstack([P+N*out(P,d[vs])[:,None],P-N*inn]); return V,[list(t) for t in T]+[[t[2]+n,t[1]+n,t[0]+n] for t in T]+[[e[1],e[0],e[0]+n,e[1]+n] for e in B]
def crop2(c,poly,h=.017,side=.004,seed=4,clump=.0042,gap=.115,tris=2600,edge=9.,vox=.0032,fade=(62,-30),mat='hair',name='hair'):
    """close at the sides, full on top, a scalloped edge of small coils"""
    f=c.face=getattr(c,'face',None) or Face(c); w=Wrap(c,f); k=f.k; d=hairmask(c,w,poly(k)); c0=np.array([0,w.cy,k['ear'][2]+.030]); top=(k['top']-f.cz)*1000
    def out(P,dd):
        z=(P[:,2]-f.cz)*1000; t=pt.smoothstep(38,top-34,z); return .0020+(side+(h-side)*t)*pt.smoothstep(0,edge,dd)
    V,F=_shell(c,d,out); r=np.random.default_rng(seed); u=r.normal(size=(9000,3)); u/=np.linalg.norm(u,axis=1)[:,None]; CC=[]
    for q in u:
        if q[2]>-.3 and all(np.linalg.norm(q-v)>gap for v in CC): CC.append(q)
    tr=cKDTree(np.array(CC))
    def push(Q): e=(Q-c0); e/=np.linalg.norm(e,axis=1)[:,None]; g=tr.query(e)[0]; return clump*(np.sqrt(np.clip(1-(g/(gap*.85))**2,0,1))-.45)*pt.smoothstep(34,62,(Q[:,2]-f.cz)*1000)
    o=solid(name,V,F,vox,2,push); add(c,o,tris,mat); c.cfg.setdefault('rigid',{})[name]='head'; return o
def locs(c,poly,n=46,ln=.052,r0=.0058,seed=0,tris=70,mat='hair',name='hair',zmin=48,cap=.006):
    """short locs, each its own tapered rope, thrown out from the crown and falling at the ends"""
    f=c.face=getattr(c,'face',None) or Face(c); w=Wrap(c,f); k=f.k; d=hairmask(c,w,poly(k)); P=c.P[:13380]; N=bl.normals(c.body); r=np.random.default_rng(seed); zz=(P[:,2]-f.cz)*1000; ids=np.where((d>2)&(zz>zmin))[0]; r.shuffle(ids); pick=[]
    gap=.026
    while len(pick)<n and gap>.008:
        for i in ids:
            if len(pick)<n and all(np.linalg.norm(P[i]-P[j])>gap for j in pick): pick.append(i)
        gap*=.9
    crown=np.array([0,w.cy+.012,k['top']+.0]); obs=[]
    for i in pick:
        p=P[i]; o_=p-crown; o_[2]=0; R=np.linalg.norm(o_); o_/=R+1e-6; up=np.clip(1-R/.085,0,1); a=r.normal(0,.35); ca,sa=math.cos(a),math.sin(a); o_=np.array([o_[0]*ca-o_[1]*sa,o_[0]*sa+o_[1]*ca,0]); L=ln*r.uniform(.72,1.25); lift=.55+.75*up+r.uniform(-.1,.25); fall=r.uniform(.55,1.0)*(1.15-up*.7)
        q=[p-N[i]*.005,p+N[i]*L*.20+o_*L*.10+np.array([0,0,L*.16*lift]),p+N[i]*L*.26+o_*L*.40+np.array([0,0,L*.20*lift]),p+N[i]*L*.24+o_*L*.68+np.array([0,0,L*(.12*lift-.22*fall)]),p+N[i]*L*.20+o_*L*.84+np.array([0,0,L*(.0-.50*fall)])]
        t=tube([Vector(x) for x in q],[r0*.8,r0*1.0,r0*1.12,r0*1.0,r0*.45],7); obs.append(t)
    V,F=_shell(c,d,lambda P_,dd:.001+cap*pt.smoothstep(0,10,dd)*pt.smoothstep(20,60,(P_[:,2]-f.cz)*1000)); obs.append(bl.mesh('cap',V,F)); bl.sel(*obs); bpy.ops.object.join(); o=obs[0]; o.name=name; add(c,o,tris*len(pick)+500,mat); c.cfg.setdefault('rigid',{})[name]='head'; return o
# ---- clothes
def clean(o,it=14,f=.5,c=None,off=.004):
    """take the crumple out of a simulated cloth, and keep it off the body"""
    s=o.modifiers.new('sm','SMOOTH'); s.iterations=it; s.factor=f; bl.apply(o)
    if c is not None:
        t=bvh(c.body); Q=bl.co(o)
        for i,q in enumerate(Q):
            h=t.find_nearest(Vector(q),.05)
            if h[0] is not None:
                d=(Vector(q)-h[0]).dot(h[1])
                if d<off: Q[i]=np.array(h[0]+h[1]*off)
        bl.setco(o,Q)
    bl.smooth(o); return o
def softnormals(r=dict(linen=.045,trouser=.05,apron=.06,indigo=.012,hair=.030),amt=.9):
    def fn(c,P,N,pp,names,mats):
        out=N.copy()
        for k,m in enumerate(mats):
            q=pp==k; R=r.get(names[k],r.get(m))
            if not q.any() or not R: continue
            t=cKDTree(P[q]); idx=t.query_ball_point(P[q],R); Nq=N[q]; Pq=P[q]; S=np.empty_like(Nq)
            for i,j in enumerate(idx): j=np.array(j); d=((Pq[j]-Pq[i])**2).sum(1); w=np.exp(-d/(R*.6)**2)*np.clip(Nq[j]@Nq[i]+.35,0,None); S[i]=(Nq[j]*w[:,None]).sum(0)
            S/=np.linalg.norm(S,axis=1)[:,None]+1e-9; n=Nq*(1-amt)+S*amt; out[q]=n/(np.linalg.norm(n,axis=1)[:,None]+1e-9)
        return out
    return fn
def drape(c,name,U,rows,mat,tris,off=.010,thick=.0035,cy=0.,hull=10,Rmax=.55,cols=37,fold=None,lift=None):
    """a panel hung on the front of the figure. rows: (height, half width in metres) from the top down"""
    t=bvh(U); n=len(rows); R=np.zeros((n,cols)); A=np.zeros((n,cols))
    for i,(z,hw) in enumerate(rows):
        r0=.16
        for _ in range(4): r0=.5*(r0+(lambda h:Rmax-h[3] if h[0] is not None else r0)(t.ray_cast(Vector((0,cy-Rmax,z)),Vector((0,1,0)),Rmax)))
        for j in range(cols):
            a=(j/(cols-1)*2-1)*hw/max(r0,.12); d=Vector((math.sin(a),-math.cos(a),0)); h=t.ray_cast(Vector((0,cy,z))+d*Rmax,-d,Rmax); A[i,j]=a; R[i,j]=Rmax-h[3] if h[0] is not None else np.nan
    for i in range(n):
        if np.isnan(R[i]).all(): R[i]=R[i-1]
        ok=~np.isnan(R[i]); R[i]=np.interp(np.arange(cols),np.where(ok)[0],R[i][ok])
    for _ in range(hull):   # bridge the hollows, both ways
        m=R.copy(); m[:,1:-1]=np.maximum(R[:,1:-1],(R[:,:-2]+R[:,2:])/2); m[1:-1]=np.maximum(m[1:-1],(R[:-2]+R[2:])/2); R=m
    for i in range(1,n): R[i]=np.maximum(R[i],R[i-1]-.012)
    R=ndi.gaussian_filter(R,(1.0,1.2)); V=[];F=[]
    for i,(z,hw) in enumerate(rows):
        for j in range(cols):
            a=A[i,j]; u=j/(cols-1)*2-1; r_=R[i,j]+off+(fold(u,i/(n-1)) if fold else 0); V.append((math.sin(a)*r_,cy-math.cos(a)*r_,z+(lift(u,i/(n-1)) if lift else 0)))
    for i in range(n-1):
        for j in range(cols-1): F.append([i*cols+j,(i+1)*cols+j,(i+1)*cols+j+1,i*cols+j+1])
    o=bl.mesh(name,V,F); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=thick; s.offset=0; bl.apply(o); fixn(o); return add(c,o,tris,mat)
def buckle(c,U,x,z,w=.040,h=.034,bone='spine.003',cy=0.,name='bk'):
    """a square frame on the strap, and the stud below it"""
    t=bvh(U); hit=t.ray_cast(Vector((x,-1,z)),Vector((0,1,0)),2); p,n=hit[0],Vector(hit[1]); n.z*=.4; n.normalize(); u=Vector((0,0,1)); u=(u-n*u.dot(n)).normalized(); s=u.cross(n).normalized(); obs=[]
    M=Matrix((s,n,u)).transposed().to_4x4(); M.translation=p+n*.004
    bars=[((w,.006,.0046),(0,0,h/2)),((w,.006,.0046),(0,0,-h/2)),((.0046,.006,h+.0046),(w/2,0,0)),((.0046,.006,h+.0046),(-w/2,0,0)),((.0036,.004,h*.9),(0,.002,0))]
    for q,(sz,lc) in enumerate(bars): b_=box('b',sz,lc,.001,seg=1); b_.data.transform(M); obs.append(b_)
    cb=cyl('stud',(0,0,-h*.5-.022),.0068,.006,rot=(math.pi/2,0,0),v=10); cb.data.transform(M); obs.append(cb); bl.sel(*obs); bpy.ops.object.join(); o=obs[0]; o.name=name; add(c,o,190,'steel'); c.cfg.setdefault('rigid',{})[name]=bone
    tb=box('tab',(w*.86,.0045,.050),(0,-.002,-h*.5-.016),.002,seg=1); tb.data.transform(M); tb.name=name+'t'; add(c,tb,44,'brace'); c.cfg['rigid'][name+'t']=bone; return o
def paintfolds(shade=.74,line=1.):
    """each fold is one tapering wedge of shadow with a fine ink line down its root"""
    def fn(c,D,nm,ao,Kp,mask,mats,P,N):
        out=D.copy(); T=bvh(c.cfg['_surf'])
        for (mt,pts,w,kind) in c.cfg['folds2'](c):
            ks=[k for k,x in enumerate(mats) if x==mt]; q=mask&np.isin(Kp,ks)
            pp=crom(pts,6); pp=np.array([onto(T,p) for p in pp]); e0,e1=pp[0].copy(),pp[-1].copy(); pp=ndi.gaussian_filter1d(pp,2.2,axis=0,mode='nearest'); pp=np.array([onto(T,p) for p in pp]); pp=ndi.gaussian_filter1d(pp,1.0,axis=0,mode='nearest')
            w=np.array(w,float); W2=w*.0019
            if kind in('s','b'):
                prof=np.array([W2[0]*.95,W2[0],*(W2[1:]*.92)]); a=stroke3(P,pp,prof,near=.018)*q; out=out*(1-a[...,None])+D*np.array((shade*.95,shade*.95,shade))*a[...,None]
            if kind in('l','b'):
                t_=np.linspace(0,1,len(pp)); lw=np.interp(np.linspace(0,1,7),np.linspace(0,1,len(w)),w)*(.17 if kind=='b' else 1); path=pp
                if kind=='b':   # the ink runs down one edge of the shadow, not its middle
                    g=np.gradient(pp,axis=0); g/=np.linalg.norm(g,axis=1)[:,None]+1e-9; nn=np.array([np.array(T.find_nearest(Vector(p))[1]) for p in pp]); sd=np.cross(nn,g); sd/=np.linalg.norm(sd,axis=1)[:,None]+1e-9; path=pp+sd*(np.interp(t_,np.linspace(0,1,len(prof)),prof)*.42)[:,None]; lw=np.r_[lw[0]*.5,lw]
                a=stroke3(P,path,lw*line*.001,near=.005)*q; out=out*(1-a[...,None])+K*1.6*a[...,None]
        return out
    return fn
def folds2(c):
    H=c.HB; zw=waistz(c); r=np.random.default_rng(c.cfg.get('seed',1)); S=[]; hy=H['hips'][1]; L='linen'; A=lambda *p:np.array(p,float)
    for s,sg in (('L',1),('R',-1)):
        ua=A(*H[f'upper_arm.{s}']);fa=A(*H[f'forearm.{s}']); d=(fa-ua)/np.linalg.norm(fa-ua); ln=np.linalg.norm(fa-ua); ap=A(ua[0]-sg*.030,ua[1],ua[2]-.080)
        for fy in (-1,1):
            o=A(0,fy*.075,0)
            S+=[(L,[ap+o,ap+o+A(-sg*.045,fy*.015,.030),ap+o+A(-sg*.120,fy*.02,.050)],[19,11,.3],'b'),(L,[ap+o+A(0,0,-.03),ap+o+A(-sg*.05,fy*.02,-.050),ap+o+A(-sg*.095,fy*.02,-.135)],[18,12,.3],'b'),(L,[ap+o+A(sg*.005,0,-.06),ap+o+A(-sg*.028,fy*.02,-.11),ap+o+A(-sg*.045,fy*.02,-.22)],[13,10,.3],'b')]
            # the seam where the sleeve is set in
            S.append((L,[ap+o+A(sg*.018,0,.012),ap+o+A(sg*.022,fy*.0,.055),A(ua[0]+sg*.004,ua[1]+fy*.055,ua[2]+.030),A(ua[0]-sg*.004,ua[1]+fy*.02,ua[2]+.055)],[2.0,1.7,1.7,.4],'l'))
            u=np.cross(d,[0,fy,0]); 
            for t,k,wd in ((.30,1,13),(.55,-1,17),(.78,1,18),(.95,-1,15)): p=ua+d*ln*t+o*.75; S.append((L,[p+u*.058*k,p+u*.012*k-d*.026,p-u*.042*k-d*.062],[wd,wd*.7,.3],'b'))
        for k in range(4): x=sg*(.035+.034*k+r.uniform(-.006,.006)); h=r.uniform(.07,.15); S.append((L,[A(x,hy-.14,zw+.005),A(x+sg*.004,hy-.14,zw+h*.5),A(x+sg*.016,hy-.14,zw+h)],[11,7,.3],'b')); S.append((L,[A(x,hy+.14,zw+.005),A(x+sg*.004,hy+.14,zw+h)],[10,.3],'b'))
        th=A(*H[f'thigh.{s}']);kn=A(*H[f'shin.{s}']);ft=A(*H[f'foot.{s}']); M='trouser'
        for dz,wd in ((.050,12),(-.005,16),(-.060,12)):
            for fy in (-1,1): S.append((M,[kn+A(-sg*.055,fy*.05,dz),kn+A(0,fy*.08,dz-.018),kn+A(sg*.050,fy*.055,dz+.006)],[wd,wd*.7,.3],'b'))
        for dz in (.10,.15): S.append((M,[ft+A(-sg*.055,-.04,dz),ft+A(0,-.07,dz-.018),ft+A(sg*.05,-.04,dz+.006)],[13,10,.3],'b'))
        S.append((M,[th+A(sg*.02,.10,-.06),th+A(sg*.05,.10,-.10),th+A(sg*.085,.06,-.12)],[13,9,.3],'b')); S.append((M,[th+A(sg*.085,0,-.02),kn+A(sg*.06,0,0),ft+A(sg*.05,.01,.09)],[1.5,1.5,1.5],'l'))
        if c.cfg.get('apronfolds'):
            for x,z0,z1,wd in ((.045,zw+.02,zw+.20,13),(.100,zw-.02,zw+.10,14),(.060,zw-.06,zw-.40,16),(.125,zw-.05,zw-.32,16)): S.append(('apron',[A(sg*x,-.3,z0),A(sg*(x+.010),-.3,(z0+z1)/2),A(sg*(x+.028),-.3,z1)],[wd,wd*.75,.3],'b'))
    if c.cfg.get('extrafolds'): S+=c.cfg['extrafolds'](c)
    return S
GLOVE=(.36,.235,.135)
def body_skin(paint,glove=None,nails=True):
    """skin, painted straight onto the body; hands may be gloved"""
    def fn(c,size,dec,morphs):
        H=c.HB; Wh=np.stack([W[:13380,[BI[n] for n in mh.BONES if n.endswith('.'+s) and (n[:4]=='hand' or n[:5]=='thumb' or n[:2]=='f_')]].sum(1) for s in 'LR'],1).max(1); th=cKDTree(c.P[:13380])
        def pf(c,P,N,MU,col,rough,hgt):
            col=paint(c,P,N); sh=P.shape[:-1]; q=(np.abs(P[...,0])>.25); Q=P[q]; D_=np.array(paint_S(paint))*np.array((.70,.62,.62)) if False else None
            if q.any():
                d,i=th.query(Q,k=3); w=1/(d+1e-4); w/=w.sum(1)[:,None]; hw=(Wh[i]*w).sum(1); g=np.zeros(sh,bool); g[q]=hw>.45
                if glove is not None:
                    G=np.array(glove); n_=pt.vnoise(P,9,3); col[g]=G; col[g&(n_>.66)]=G*.86
                KN=np.zeros(sh,np.float32); SH=np.zeros(sh,np.float32); Tb=bvh(c.body)
                # where one finger lies against the next, a line
                gi=np.where(g)[0] if g.ndim==1 else None; Pg=P[g]; FN=np.stack([W[:13380,[BI[n] for n in mh.BONES if n.startswith(f_+'.')]].sum(1) for f_ in ('thumb','f_index','f_middle','f_ring','f_pinky')],1); own=np.where(FN.max(1)>.55,FN.argmax(1),-1); dn,ii=th.query(Pg,k=1); oi=own[ii]; cr=np.zeros(len(Pg),np.float32)
                for f_ in range(5):
                    o_=np.where((own>=0)&(own!=f_))[0]; q_=oi==f_
                    if q_.any(): dd,_=cKDTree(c.P[o_]).query(Pg[q_],k=2); cr[q_]=np.clip((.0066-dd.mean(1))/.0012,0,1)
                KN[g]=cr
                for s in 'LR':
                    fw=A_(H[f'f_middle.01.{s}'])-A_(H[f'hand.{s}']); fw/=np.linalg.norm(fw); ac=A_(H[f'f_index.01.{s}'])-A_(H[f'f_pinky.01.{s}']); ac/=np.linalg.norm(ac); up=np.cross(fw,ac); up*=np.sign(up[2]) or 1
                    for f_ in ('f_index','f_middle','f_ring','f_pinky'):
                        for j,l_ in ((1,.0085),(2,.0072),(3,.0062)):
                            p=A_(H[f'{f_}.0{j}.{s}']); h_=Tb.ray_cast(Vector(p+up*.05),Vector(-up),.06); p=np.array(h_[0]) if h_[0] is not None else p+up*.012
                            for o_ in ((-.0022,.0022) if j>1 else (0,)): e=np.array([p-ac*l_+fw*o_,p+fw*(o_*1.8+(.003 if j==1 else 0)),p+ac*l_+fw*o_]); KN=np.maximum(KN,stroke3(P,crom(e,4),np.array([.0004,.0024,.0004]),near=.005))
                    if glove is not None:
                        a0=A_(H[f'hand.{s}'])
                        for off_,l_ in ((-.25,.045),(.25,.05),(0,.03)): e=np.array([a0+fw*.005+ac*.05*off_*2+up*.018,a0+fw*l_+ac*.05*off_*2.4+up*.018]); SH=np.maximum(SH,stroke3(P,crom(e,6),np.array([.0075,.0005]),near=.006))
                col=col*(1-SH[...,None]*.26); col=col*(1-KN[...,None])+LN*KN[...,None]
            return col,rough,hgt
        O_=skinp.OUT; skinp.OUT='/tmp'; r=skinp.make_skin(beard=0,sweat=0,paintfn=pf)(c,size,1.0,morphs); skinp.OUT=O_; os.replace(f"/tmp/{c.cfg['name']}_s_d.webp",f"{INKOUT}/{c.cfg['name']}_s_d.webp")
        q=r[0]; hn=headnormals(c); t=cKDTree(q['pos']); ids=t.query_ball_point(q['pos'],.022); n=q['nor'].copy(); arm=np.abs(q['pos'][:,0])>.2
        for i in np.where(arm)[0]: j=np.array(ids[i]); g=n[j]; k_=np.clip(g@n[i]+.2,0,None); v=(g*k_[:,None]).sum(0); q['nor'][i]=v/np.linalg.norm(v)
        q['nor']=np.where(arm[:,None],q['nor'],hn(q['pos'],q['nor'])); return r
    return fn
A_=lambda x:np.array(x,float)

def kerchief(c,U,mat='indigo',cy=None,front=None):
    """a square folded to a triangle: rolled round the neck, full at the front, knotted, with two loose ends"""
    H=c.HB; t=bvh(U); nk=np.array(H['neck'])+np.array([0,-.010,.030]); n=48; rows=7; V=[];F=[]; tilt=.30
    for r in range(rows):
        v=r/(rows-1)
        for i in range(n):
            a=2*math.pi*i/n-math.pi; fr=math.exp(-(a/.80)**2); d=Vector((math.sin(a),-math.cos(a),0)); z=nk[2]+.030+(-math.cos(a)*-1)*0-math.cos(a)*tilt*.055-v*(.046+.060*fr); o=Vector((nk[0],nk[1]-.0,z)); h=t.ray_cast(o+d*.22,-d,.22); R=.22-h[3] if h[0] is not None else .07
            V.append([o.x+d.x*R,o.y+d.y*R,z,d.x,d.y,a,v,fr])
    V=np.array(V).reshape(rows,n,8); R=np.hypot(V[...,0]-nk[0],V[...,1]-nk[1]); R=np.minimum(R,.135)
    for _ in range(6): R=np.maximum(R,(np.roll(R,1,1)+np.roll(R,-1,1))/2)
    R=ndi.gaussian_filter(R,(1,1.5),mode=('nearest','wrap')); a=V[...,5]; v=V[...,6]; fr=V[...,7]
    bulge=.010+.012*np.sin(np.clip(v,0,1)*math.pi)*(1-.3*fr)+.0045*np.sin(v*math.pi*3.2+np.cos(a)*1.2)*(1-v*.4); bulge[-1]-=.004; bulge[0]-=.003
    X=np.stack([nk[0]+V[...,3]*(R+bulge),nk[1]+V[...,4]*(R+bulge),V[...,2]],-1)
    for r in range(rows-1):
        for i in range(n): j=(i+1)%n; F.append([r*n+i,(r+1)*n+i,(r+1)*n+j,r*n+j])
    o=bl.mesh('kerchief',X.reshape(-1,3),F); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.007; s.offset=-1; bl.apply(o); s=o.modifiers.new('b','SUBSURF'); s.levels=1; bl.apply(o); fixn(o); add(c,o,900,mat)
    p=Vector(X[-1,n//2]); obs=[]; k=box('knot',(.030,.024,.028),tuple(p+Vector((0,-.007,-.005))),.009,seg=3); obs.append(k)
    for sg,ln,sp,wd in ((1,.078,.030,.0165),(-1,.070,.036,.0155)):
        b_=[];m=9; ft=np.linspace(0,1,m); BT_=bvh(front) if front is not None else t; ys=[]
        for f in ft: h=BT_.ray_cast(Vector((p.x+sg*(.006+sp*f**.9),-1,p.z-.010-ln*f)),Vector((0,1,0)),2); ys.append(h[0].y if h[0] is not None else p.y)
        ys=np.array(ys); ys[0]=min(ys[0],p.y); ys=np.polyval(np.polyfit(ft,ys,2),ft)-np.maximum(0,(np.polyval(np.polyfit(ft,ys,2),ft)-ys)).max()*0-.012; ys=np.minimum(ys,np.array([ys.min()+.012]*m))
        for q in range(m):
            f=ft[q]; w=.004+wd*math.sin(min(1,f/.62)*math.pi/2)*(1 if f<.62 else max(0,1-((f-.62)/.38)**1.15)); cx=p.x+sg*(.006+sp*f**.9); zz=p.z-.010-ln*f; y=ys[q]-.007*math.sin(f*math.pi); sl=.010*sg*f
            b_+= [(cx-w,y+.004,zz+sl),(cx-w*.1,y-.006,zz),(cx+w,y+.004,zz-sl)]
        F2=[[q*3+j,(q+1)*3+j,(q+1)*3+j+1,q*3+j+1] for q in range(m-1) for j in (0,1)]; e=bl.mesh('tail',b_,F2); s=e.modifiers.new('s','SOLIDIFY'); s.thickness=.006; bl.apply(e); fixn(e); obs.append(e)
    bl.sel(*obs); bpy.ops.object.join(); obs[0].name='knot'; add(c,obs[0],620,mat); c.cfg['_knot']=np.array(p); return join_tmp([o,obs[0]])

def kerch_lines(c,mat='indigo'):
    """the rolls of the neckerchief, sweeping from the nape to the knot"""
    H=c.HB; n=np.array(H['neck'])+np.array([0,-.010,.030]); S=[]
    for sg in (1,-1):
        for (a0,z0,a1,z1,w) in ((1.9,.012,.25,-.052,9),(1.5,.030,.30,-.020,8),(1.0,-.020,.10,-.072,7)):
            P=[]
            for t in np.linspace(0,1,4): a=sg*(a0+(a1-a0)*t); z=z0+(z1-z0)*t**1.3; P.append(n+np.array([math.sin(a)*.11,-math.cos(a)*.11,z]))
            S.append((mat,P,[.3,w,w*.8,.3],'b'))
    kz=c.cfg.get('_knot')
    if kz is not None:
        for sg in (1,-1): S.append((mat,[kz+np.array([sg*.004,-.02,-.018]),kz+np.array([sg*.017,-.02,-.050]),kz+np.array([sg*.026,-.02,-.078])],[5,3.5,.3],'b'))
    return S

UVW=dict(linen=1.35,apron=1.1,indigo=1.3,trouser=.85,hair=.75,boot=.6,leather=.7,bag=.6,brace=.8,steel=.7,brass=.4,iron=.7,glove=.9)
