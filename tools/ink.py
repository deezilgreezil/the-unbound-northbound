"""Redrawing the cast for the inked look: bolder heads, solid hair, faces and folds drawn by line instead of photographed."""
from chars import *; import skinp
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
DM=.1
def eyec(V):
    r=[]
    for g in ('helper-l-eye','helper-r-eye'):
        ev=np.unique(np.concatenate([b.F[i] for i in np.where(b.G==g)[0]])); r.append((V[ev].min(0)+V[ev].max(0))/2)
    return r
def warp(head=1.07,eye=(1.16,1.34),nose=.9,jaw=.88,chin=.05,gaunt=.03,brow=.03,hands=1.08,neck=1.0,lids=0,mouth=1.0,lift=0):
    """MakeHuman space, decimetres: x right, y up, z forward"""
    def fn(V):
        V=V.copy(); H=mh.bone_heads(V); hw=W[:,BI['head']]; e=eyec(V); ey=(e[0][1]+e[1][1])/2; ex=abs(e[0][0]); ez=(e[0][2]+e[1][2])/2; hd=(hw>.3)
        for c in e:   # bigger eyes
            dx=(V[:,0]-c[0])/(ex*.62); dy=(V[:,1]-c[1])/(ex*.50); k=np.exp(-(dx*dx+dy*dy)**1.5)*hd*(V[:,2]>c[2]-.22)
            V[:,0]=c[0]+(V[:,0]-c[0])*(1+(eye[0]-1)*k); V[:,1]=c[1]+(V[:,1]-c[1])*(1+(eye[1]-1)*k)+lift*k
            if lids: V[:,1]-=lids*np.exp(-((V[:,0]-c[0])/(ex*.5))**2-((V[:,1]-c[1]-.09)/.05)**2)*hd*(V[:,2]>c[2]+.02)
        front=hd&(V[:,2]>ez-.35); u=(ey-V[:,1])/ex   # 0 at the eyes, about 3.3 at the chin
        k=np.exp(-((V[:,0])/(ex*.55))**4)*np.exp(-((u-1.25)/.75)**4)*front; V[:,0]*=1+(nose-1)*k
        k=np.clip((u-1.2)/1.8,0,1)**1.2*hd; V[:,0]*=1+(jaw-1)*k                      # taper to the chin
        k=np.exp(-((u-3.15)/.55)**2)*np.exp(-(V[:,0]/(ex*.6))**2)*front; V[:,2]+=chin*k; V[:,1]-=chin*.7*k
        for s in (1,-1): k=np.exp(-((V[:,0]-s*ex*1.45)/(ex*.45))**2-((u-1.75)/.5)**2)*front; V[:,2]-=gaunt*k; V[:,0]-=s*gaunt*.8*k
        k=np.exp(-((u+.62)/.28)**2)*np.exp(-(V[:,0]/(ex*1.5))**4)*front; V[:,2]+=brow*k; V[:,1]-=brow*.5*k
        if mouth!=1: k=np.exp(-((u-2.05)/.4)**4)*np.exp(-(V[:,0]/(ex*1.2))**4)*front; V[:,0]*=1+(mouth-1)*k
        c=H['head']; V=c+(V-c)*(1+(head-1)*hw)[:,None]
        for s in 'LR':
            hk=W[:,[i for i,n in enumerate(mh.BONES) if n.endswith('.'+s) and (n[:4]=='hand' or n[:5]=='thumb' or n[:2]=='f_')]].sum(1); c=H[f'hand.{s}']; V=c+(V-c)*(1+(hands-1)*hk)[:,None]
        return V
    return fn
class Face:
    """front map of the head: depth and normals on a millimetre grid, so a face can be drawn where this one really is"""
    R=3  # pixels per mm
    def __init__(s,c):
        s.c=c; k=skinp.face_marks(c); s.k=k; s.cz=k['eye'][2]; s.W=int(240*s.R); s.H=int(300*s.R); t=bvh(c.body); st=3
        xs=np.arange(0,s.W,st);zs=np.arange(0,s.H,st); D=np.full((len(zs),len(xs)),np.nan); N=np.zeros((len(zs),len(xs),3))
        for i,z in enumerate(zs):
            for j,x in enumerate(xs):
                p=s.world(x,z); h=t.ray_cast(Vector((p[0],-1,p[1])),Vector((0,1,0)),2)
                if h[0] is not None and h[0].y<k['ear'][1]+.01: D[i,j]=h[0].y; N[i,j]=h[1]
        s.D=ndi.zoom(np.nan_to_num(D,nan=.3),st,order=1)[:s.H,:s.W]; s.ok=ndi.zoom((~np.isnan(D)).astype(float),st,order=1)[:s.H,:s.W]>.5; s.N=ndi.zoom(N,(st,st,1),order=1)[:s.H,:s.W]
        s.eyes=[]
        for g in ('helper-l-eye','helper-r-eye'):
            ev=np.unique(np.concatenate([b.F[i] for i in np.where(b.G==g)[0]])); Q=c.P[ev]; ce=(Q.min(0)+Q.max(0))/2; r=(Q.max(0)-Q.min(0))/2; X,Z=np.meshgrid(np.arange(s.W),np.arange(s.H)); w=s.world(X,Z); q=1-((w[0]-ce[0])/r[0])**2-((w[1]-ce[2])/r[2])**2; yb=ce[1]-r[1]*np.sqrt(np.clip(q,0,1)); op=(q>0)&(yb<s.D-.0002); l,n=ndi.label(op); 
            if n>1: op=l==(1+np.argmax(ndi.sum(op,l,range(1,n+1))))
            s.eyes.append(dict(c=s.px(ce[0],ce[2]),r=r*1000,open=op,ce=ce,rr=r))
        # the seam of the lips: the deepest groove near the teeth, column by column
        mx=int(26*s.R); cx=s.W//2; z0=s.px(0,k['mz'])[1]; d2=ndi.gaussian_filter1d(ndi.gaussian_filter(s.D,2),3,axis=0); win=int(9*s.R); s.lip=[]
        for x in range(cx-mx,cx+mx+1,3): col=d2[z0-win:z0+win,x]; g=col-ndi.gaussian_filter1d(col,8); s.lip.append((x,z0-win+int(np.argmax(g))))
        nz=slice(s.px(0,s.cz-.005)[1],s.px(0,k['mz']+.012)[1]); s.tip=(cx,nz.start+int(np.argmin(s.D[nz,cx])))
        if getattr(c,'cfg',{}).get('tipk'): a_=s.px(0,s.cz)[1]; s.tip=(cx,int(a_+(z0-a_)*c.cfg['tipk']))
    def world(s,x,z): return (np.asarray(x)/s.R-120)/1000, s.cz+(120-np.asarray(z)/s.R)/1000
    def px(s,x,z): return (int((x*1000+120)*s.R),int((120-(z-s.cz)*1000)*s.R))
K=np.array((.020,.012,.016))
def crom(P,n=14):
    P=np.array(P,float); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(Q)-2):
        a,b_,c_,d=Q[i-1:i+3]
        for t in np.linspace(0,1,n,endpoint=False): o.append(.5*((2*b_)+(-a+c_)*t+(2*a-5*b_+4*c_-d)*t*t+(-a+3*b_-3*c_+d)*t**3))
    o.append(Q[-2]); return np.array(o)
class Pen:
    """vector drawing over the face map, in millimetres from between the eyes (x to his left, y down)"""
    S=2
    def __init__(s,f): s.f=f; s.w=f.W*s.S; s.h=f.H*s.S; s.layers=[]
    def xy(s,P): P=np.asarray(P,float); return np.c_[(P[:,0]+120)*s.f.R*s.S,(120+P[:,1])*s.f.R*s.S]
    def mask(s,polys):
        im=Image.new('L',(s.w,s.h),0); d=ImageDraw.Draw(im)
        for p in polys: d.polygon([tuple(q) for q in s.xy(p)],fill=255)
        return np.asarray(im.resize((s.f.W,s.f.H),Image.BOX)).astype(np.float32)/255
    def fill(s,poly,col,a=1.,curve=True,clip=None):
        m=s.mask([crom(list(poly)+[poly[0]]) if curve else poly])*a
        if clip is not None: m=m*clip
        s.layers.append((m,np.array(col))); return m
    def line(s,pts,w,col=K,a=1.,clip=None):
        """w: widths in mm, spread along the line"""
        c=crom(pts); t=np.linspace(0,1,len(c)); ww=np.interp(t,np.linspace(0,1,len(w)),w)/2; g=np.gradient(c,axis=0); n=np.c_[-g[:,1],g[:,0]]/(np.linalg.norm(g,axis=1)[:,None]+1e-9)
        m=s.mask([np.vstack([c+n*ww[:,None],(c-n*ww[:,None])[::-1]])])*a
        if clip is not None: m=m*clip
        s.layers.append((m,np.array(col))); return m
def mir(P): return [(-x,y) for x,y in P]
def lids(f,e):
    """outline of one eye's opening in pen space, inner corner first"""
    m=e['open']; xs=np.where(m.any(0))[0]; X=np.linspace(xs[0],xs[-1],13).round().astype(int); up=[];lo=[]
    for x in X: z=np.where(m[:,x])[0]; up.append((x/f.R-120,z[0]/f.R-120)); lo.append((x/f.R-120,z[-1]/f.R-120))
    up=np.array(up);lo=np.array(lo); 
    for a in (up,lo): a[1:-1,1]=ndi.gaussian_filter1d(a[:,1],1.0)[1:-1]
    mid=(up[[0,-1]]+lo[[0,-1]])/2; up[[0,-1]]=mid; lo[[0,-1]]=mid
    if e['ce'][0]<0: up=up[::-1];lo=lo[::-1]
    return up,lo
def draw(f,st):
    """st: tone, shade, lip, hair colours and a few proportions"""
    p=Pen(f); S=np.array(st['tone']); D=S*np.array(st.get('shmul',(.52,.44,.50))); H=np.array(st['hair']); k=st; lipx=(f.lip[-1][0]-f.lip[0][0])/2/f.R*k.get('lipw',1.); lz=np.median([z for _,z in f.lip])/f.R-120; tz=f.tip[1]/f.R-120; chin=(f.cz-f.k['chinz'])*1000
    L=[lids(f,e) for e in f.eyes]; side=[1 if e['ce'][0]>0 else -1 for e in f.eyes]
    up,lo=L[side.index(1)]; ic=up[0];oc=up[-1]; top=up[:,1].min(); ew=oc[0]-ic[0]; bz=top-k.get('browgap',7.5)
    both=lambda fn,*a,**kw:[fn(q,*a,**kw) for q in (lambda P:(P,mir(P)))(a[0])] if False else None
    def two(kind,P,*a,**kw):
        for q in (P,mir(P)): getattr(p,kind)(q,*a,**kw)
    # --- shadow shapes
    two('fill',[(ic[0]-6,bz+2.5),(ic[0]+4,bz+3.5),(ic[0]+ew*.45,top-1.2),(ic[0]+2,ic[1]-.5),(ic[0]-4.5,ic[1]+3),(ic[0]-7.5,ic[1]-3)],D,.95)       # under the brow, inside
    two('fill',[(oc[0]-ew*.45,bz+4),(oc[0]+4,bz+5.5),(oc[0]+5.5,oc[1]-1.5),(oc[0]-1,top+.5)],D,.8)
    p.fill([(-ic[0]+7,ic[1]+2),(-4.5,tz-16),(-6.0,tz-6),(-13.5,tz+.5),(-16.5,tz+4.5),(-19,tz-1),(-13.5,tz-14)],D,.9)        # one side of the nose
    nw=k.get('nosew',15.5); p.fill([(-nw+2,tz+4.2),(-7,tz+3.0),(0,tz+4.6),(7,tz+3.0),(nw-2,tz+4.2),(nw-5,tz+8.4),(4,tz+8.6),(0,tz+10),(-4,tz+8.6),(-nw+5,tz+8.4)],D,1)
    g=k.get('gaunt',1.); ck=(ic[1]+lz)/2
    two('fill',[(lipx+36,ck-7),(lipx+24,ck+1.5),(lipx+15,ck+6.5),(lipx+5.5,lz-5.5),(lipx+11,lz-1),(lipx+12.5,lz+9),(lipx+20,lz+1),(lipx+30,ck+9)],D,min(1,g),False)         # below the cheekbone
    p.fill([(-lipx*.62,lz+11.5),(0,lz+13.2),(lipx*.62,lz+11.5),(lipx*.42,lz+16.5),(0,lz+17.6),(-lipx*.42,lz+16.5)],D,.95)   # under the lower lip
    # --- lips
    li=np.array(k['lip']); hu=k.get('liph',(7.5,9.5)); s_=[(x/f.R-120,z/f.R-120) for x,z in f.lip if abs(z/f.R-120-lz)<2.2]; s_=[(x*k.get('lipw',1.),z) for x,z in s_]
    p.fill([(-lipx,lz),(-lipx*.55,lz-hu[0]*.75),(-lipx*.18,lz-hu[0]),(0,lz-hu[0]*.72),(lipx*.18,lz-hu[0]),(lipx*.55,lz-hu[0]*.75),(lipx,lz)]+s_[::-3],li*.72,1)
    p.fill(s_[::3]+[(lipx,lz),(lipx*.55,lz+hu[1]*.8),(0,lz+hu[1]),(-lipx*.55,lz+hu[1]*.8),(-lipx,lz)],li,1)
    p.fill([(-lipx*.34,lz+hu[1]*.38),(-.5,lz+hu[1]*.3),(lipx*.2,lz+hu[1]*.42),(0,lz+hu[1]*.62),(-lipx*.25,lz+hu[1]*.6)],li*1.35,.8)
    w=k.get('line',1.); p.line([(-lipx-2.2,lz+1.6),(-lipx*.8,lz+.3)]+s_[2:-2:4]+[(lipx*.8,lz+.3),(lipx+2.2,lz+1.6)],[.5*w,2.0*w,1.2*w,1.7*w,1.2*w,2.0*w,.5*w])
    p.line([(-lipx*.4,lz+hu[1]+.8),(0,lz+hu[1]+1.6),(lipx*.4,lz+hu[1]+.8)],[.1,1.3*w,.1])
    # --- nose
    two('line',[(nw-3.5,tz-5.5),(nw-.3,tz-2),(nw,tz+2.6),(nw-3.2,tz+5.2)],[.2,1.3*w,1.8*w,.5])
    two('fill',[(4.2,tz+5.4),(8,tz+3.9),(11.2,tz+5.2),(8.6,tz+7.0)],K,1)
    p.line([(-5.5,tz+6.4),(-2.5,tz+7.7),(0,tz+8.4),(2.5,tz+7.7),(5.5,tz+6.4)],[.3,1.3*w,1.0,1.3*w,.3])
    p.line([(-ic[0]+5.4,ic[1]-5),(-5.6,ic[1]+7),(-5.4,tz-15)],[1.2*w,.9*w,.1])
    p.line([(3.2,tz-10.5),(4.4,tz-5),(3.8,tz-1.5)],[.1,.9,.1],np.minimum(S*1.55,1),.8)          # a flat light down the bridge
    # --- eyes: heavy lash line, fold, a short lower line
    for (u,l),sd in zip(L,side):
        o=u[-1]; tl=k.get('tail',(5.0,1.2)); lash=[tuple(u[0]+np.array((-sd*2.4,1.9)))]+[tuple(q) for q in u[1:-1:2]]+[tuple(o+np.array((sd*.6,-.2))),tuple(o+np.array((sd*tl[0],tl[1])))]
        p.line(lash,np.array([.6,2.2,3.3,3.8,4.1,4.3,3.8,2.4,.2])*w)
        cr=[(u[2][0],u[2][1]-3.0),(u[5][0],u[5][1]-k.get('fold',4.2)),(u[9][0],u[9][1]-k.get('fold',4.2)+.3),(o[0]+sd*3.0,o[1]-2.6)]; p.line(cr,[.2,1.1*w,1.4*w,.2])
        p.line([tuple(l[4]+np.array((0,.7))),tuple(l[7]+np.array((0,.9))),tuple(l[10]+np.array((0,.8))),tuple(l[-1]+np.array((sd*1.2,.3)))],[.1,1.0*w,1.6*w,.6])
        p.line([(l[1][0]-sd*1.,l[1][1]+4.0),(l[4][0],l[4][1]+6.2),(l[7][0],l[7][1]+5.6)],[1.0*w,.9*w,.1],D*.6,k.get('bag',.8))
    # --- brows
    bt=k.get('browt',5.6); tilt=k.get('browtilt',2.6); a0=ic[0]-3.2; a1=oc[0]+6.5
    B=[(a0,bz+tilt+1.4),(a0+1.,bz+tilt-bt*.62),(a0+(a1-a0)*.45,bz-bt*.75-1.6),(a0+(a1-a0)*.74,bz-bt*.62-1.0),(a1,bz+2.8),(a0+(a1-a0)*.72,bz+.6),(a0+(a1-a0)*.4,bz+.2+tilt*.25)]
    two('fill',B,H,1,False if k.get('hardbrow') else True)
    two('line',[(a0-.5,bz+tilt+1.),(a0+1.5,bz+tilt-bt*.7)],[1.4,.2],H); two('line',[(a0+2.6,bz+tilt+2.2),(a0+4.2,bz+tilt-bt*.2)],[.1,1.2],H)
    p.line([(-3.4,bz-1),(-2.2,bz+4.4),(-3.2,bz+8)],[.1,1.2*w,.1]); p.line([(3.0,bz+.5),(2.2,bz+4.6)],[.1,1.0*w]) if k.get('frown',1) else 0
    # --- age and weather
    n=k.get('fold2',.9); two('line',[(nw+1.6,tz+1),(nw+6,tz+9),(lipx+7.0,lz-3),(lipx+6.4,lz+2)],[.2,1.2*n,1.3*n,.1],D*.55 if n<1 else K,min(1,n))
    for q in k.get('furrows',[]): p.line([(-22,bz-14-q),(-8,bz-16-q),(6,bz-15.2-q),(20,bz-16.4-q)],[.1,1.0,.8,.1],D*.7)
    two('line',[(lipx+33,ck-9),(lipx+22,ck-1),(lipx+14,ck+4)],[.1,1.3*g,.1],D*.6)
    if k.get('extra'): k['extra'](p,dict(S=S,D=D,H=H,ic=ic,oc=oc,bz=bz,tz=tz,lz=lz,lipx=lipx,chin=chin,nw=nw))
    return p
def eye_tex(path,iris=(.16,.075,.035),white=(.80,.76,.70),ri=.128,size=256,root=False):
    n=size*3; y,x=np.mgrid[0:n,0:n]/n-.5; r=np.hypot(x,y); c=np.ones((n,n,3))*np.array(white); sh=(y<-.055+.10*x*x*4); c[sh]=np.array(white)*np.array((.62,.60,.70))
    m=r<ri; ir=np.array(iris); c[m]=ir*.55; low=m&(y>-.005+.02*np.cos(x*22)); c[low]=ir*1.45; lo2=m&(np.hypot(x,(y-.045)*1.25)<ri*.52)&(y>.03); c[lo2]=np.minimum(ir*2.5,1)
    c[(r<ri+.006)&(r>ri-.017)]=K; c[r<ri*.40]=K; c[np.hypot(x+.045,y+.050)<.026]=(1,.97,.9); c[np.hypot(x-.045,y-.055)<.011]=(.9,.86,.8)
    im=Image.fromarray((np.clip(c,0,1)**(1/2.2)*255 if False else np.clip(c,0,1)*255).astype(np.uint8)).resize((size,size),Image.LANCZOS); a=np.asarray(im).copy(); a[:10,-10:]=(200,188,160); a[:10,-18:-10]=(86,26,24); Image.fromarray(a).save(path,quality=92)
def comp(img,layers):
    for m,c in layers: img=img*(1-m[...,None])+c*m[...,None]
    return img
def preview(f,p,st,path,light=(.45,-.75,.5)):
    S=np.array(st['tone']); L=np.array(light);L/=np.linalg.norm(L); n=ndi.gaussian_filter(f.N,(3,3,0)); lit=(n@L)/(np.linalg.norm(n,axis=-1)+1e-9)>.12
    im=comp(np.ones((f.H,f.W,3))*S,p.layers); im=np.where(lit[...,None],im*np.array((1.25,1.1,.92)),im*np.array((.50,.46,.66)))
    for e in f.eyes:
        X,Z=np.meshgrid(np.arange(f.W),np.arange(f.H)); u=(X-e['c'][0])/f.R/e['r'][0]; v=(Z-e['c'][1])/f.R/e['r'][2]; th=np.arcsin(np.clip(np.hypot(u,v),0,.99)); q=th/(math.pi*.62)*.45; a=np.arctan2(v,u); T=np.asarray(Image.open('/tmp/eye.webp').convert('RGB'))/255; o=e['open']; im[o]=pt.samp(T,(.5+q*np.cos(a))[o],1-(.5+q*np.sin(a))[o])
    im=np.where(f.ok[...,None],im,.12); Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).save(path)
INKOUT='/root/work/out/ink'; os.makedirs(INKOUT,exist_ok=True)
def jag(P,sc,seed=0): return pt.vnoise(P,sc,seed)-.5
def ink_skin(st,size=2048,morphs=True):
    """flat skin, the drawn face, a hard-edged beard; painted straight onto the body's own map"""
    def fn(c,_sz,dec,_m):
        f=Face(c); p=draw(f,st); S=np.array(st['tone']); D=S*np.array(st.get('shmul',(.52,.44,.50))); H=np.array(st['hair'])
        def paint(c,P,N,MU,col,rough,hgt):
            col=np.ones_like(P)*S; x=((P[...,0]*1000+120)*f.R); z=((120-(P[...,2]-f.cz)*1000)*f.R); k=f.k; face=(N[...,1]<.12)&(P[...,2]>f.cz-.135)&(P[...,1]<k['ear'][1]-.004)
            hd=P[...,2]>k['chinz']-.07; x_=np.abs(P[...,0])
            # under the jaw and down the neck
            neck=(P[...,2]<k['chinz']+.012)&(P[...,2]>k['chinz']-.105)&(N[...,2]<.25)&(P[...,1]<k['ear'][1]+.01)&(x_<.075); sh=neck&((P[...,2]-k['chinz']+.052+.5*x_)>0); col[sh]=D
            for m,c_ in p.layers:
                a=ndi.map_coordinates(m,[np.clip(z,0,f.H-1),np.clip(x,0,f.W-1)],order=1)*face; col=col*(1-a[...,None])+c_*a[...,None]
            # hands: knuckles and nails by rule of thumb
            if st.get('beard',0):
                bm=skinp.beard_mask(c,P)+jag(P,260,3)*.35+jag(P,90,8)*.25; b_=(bm>.5)&(N[...,2]>-.98); col[b_]=H; ed=(bm>.36)&(bm<=.5)&(pt.vnoise(P*np.array((1,1,.25)),900,4)>.52); col[ed]=col[ed]*.35+H*.65
                hi=(bm>.95)&(pt.vnoise(P*np.array((1,1,.22)),420,11)>.80); col[hi]=H*2.3
                lipm=np.zeros(P.shape[:2],bool)
            if st.get('scalp',1):
                T=np.asarray(Image.open(skinp.D_+'young_darkskinned_male_diffuse.png').convert('L')).astype(np.float32)[...,None]/255; dk=1-pt.smoothstep(.10,.17,pt.samp(ndi.gaussian_filter(T,(6,6,0)),MU[...,0],MU[...,1])[...,0]); s_=(dk+jag(P,240,5)*.3>.5)&(P[...,2]>k['ear'][2]-.03)&(MU[...,0]>.62); col[s_]=H
            if st.get('paint'): col=st['paint'](c,P,N,MU,col,f)
            return col,rough,hgt
        O_=skinp.OUT; skinp.OUT='/tmp'; r=skinp.make_skin(beard=0,sweat=0,paintfn=paint)(c,size,1.0,morphs); skinp.OUT=O_
        os.replace(f"/tmp/{c.cfg['name']}_s_d.webp",f"{INKOUT}/{c.cfg['name']}_s_d.webp")
        q=r[0]; Pq=q['pos']; k=f.k; ce=np.array([0,(k['mf']+k['back'])/2+.01,k['eye'][2]-.005]); d=(Pq-ce)/np.array([.082,.11,.125]); d/=np.linalg.norm(d,axis=1)[:,None]; w=np.clip((Pq[:,2]-k['chinz']+.005)/.03,0,1)*st.get('round',.62); n=q['nor']*(1-w[:,None])+d*w[:,None]; q['nor']=n/np.linalg.norm(n,axis=1)[:,None]
        return r
    return fn
def solid(name,P,tris_,vox,smooth=4,push=None):
    """close a patch of points into one solid lump"""
    o=bl.mesh(name,P,tris_); r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=vox; bl.apply(o)
    if smooth: s=o.modifiers.new('sm','SMOOTH'); s.iterations=smooth; s.factor=.5; bl.apply(o)
    if push is not None: Q=bl.co(o); N=bl.normals(o); bl.setco(o,Q+N*push(Q)[:,None])
    return o
def scalp(c,lo=.45,ear=-.045):
    """verts and faces of the hair region, from the base skin's painted hairline"""
    T=np.asarray(Image.open(skinp.D_+'young_darkskinned_male_diffuse.png').convert('L')).astype(np.float32)[...,None]/255; P=c.P[:13380]; vuv=np.zeros((13380,2))
    for i in c.bf:
        for v_,t in zip(b.F[i],b.FT[i]): vuv[v_]=b.T[t]
    k=skinp.face_marks(c); hd=(W[:13380,BI['head']]+W[:13380,BI['neck']]>.7)&(vuv[:,0]>.62)&(vuv[:,1]>.14); m=1-pt.smoothstep(.10,.17,pt.samp(ndi.gaussian_filter(T,(6,6,0)),vuv[:,0],vuv[:,1])[...,0]); m*=hd*(P[:,2]>k['ear'][2]+ear)
    e=np.exp(-(((P-(k['ear']*np.array([0,1,1])))[:,1:]**2).sum(1)/.022**2))*(np.abs(P[:,0])>k['w']*.86); m*=1-np.clip(e*1.5,0,1); return m,k
def shell(c,m,out,inn=.012,thr=.5):
    F=np.array([t for i in c.bf for t in skinp.tris_of(b.F[i])]); F=F[(m[F]>thr).all(1)]; vs,inv=np.unique(F,return_inverse=True); T=inv.reshape(-1,3); P=c.P[vs];N=bl.normals(c.body)[vs]; n=len(vs); E={}
    for a in T:
        for i in range(3): e=(a[i],a[(i+1)%3]); E[e]=1
    B=[e for e in E if (e[1],e[0]) not in E]; V=np.vstack([P+N*out(P,m[vs])[:,None],P-N*inn]); return V,[list(t) for t in T]+[[t[2]+n,t[1]+n,t[0]+n] for t in T]+[[e[1],e[0],e[0]+n,e[1]+n] for e in B]
def crop(c,h=.020,edge=.003,seed=0,clump=.0045,gap=.17,tris=2600,front=0.,mat='hair',name='hair',side=.006,crown=1.0,vox=.0036):
    """natural hair worn close at the sides and full on top, cut to a clean line: one lump of tight rounded coils"""
    m,k=scalp(c); top=k['top']; z0=k['ear'][2]+.030; c0=np.array([0,(k['mf']+k['back'])/2+.012,k['ear'][2]+.035])
    def out(P,mm):
        t=pt.smoothstep(z0,top-.020,P[:,2]); u=np.clip((P[:,2]-(k['ear'][2]-.03))/.05,0,1); return edge+(side-edge)*u+(h-side)*t*crown+front*np.clip((k['mf']+.055-P[:,1])/.05,0,1)*t-np.clip((k['mf']+.050-P[:,1])/.03,0,1)*(h-side)*t*.55
    V,F=shell(c,m,out); r=np.random.default_rng(seed); u=r.normal(size=(5000,3)); u/=np.linalg.norm(u,axis=1)[:,None]; CC=[]
    for q in u:
        if all(np.linalg.norm(q-w)>gap for w in CC): CC.append(q)
    CC=np.array(CC); tr=cKDTree(CC)
    def push(Q):
        d=(Q-c0); d/=np.linalg.norm(d,axis=1)[:,None]; g=tr.query(d)[0]; return clump*(np.sqrt(np.clip(1-(g/(gap*.80))**2,0,1))-.35)*pt.smoothstep(k['ear'][2]-.01,z0+.02,Q[:,2])
    o=solid(name,V,F,vox,2,push); add(c,o,tris,mat); c.cfg.setdefault('rigid',{})[name]='head'; return o
def twists(c,n=120,ln=.030,r0=.0062,seed=0,tris=26,droop=.5,mat='hair',name='hair',grow=1.0):
    """short twists: many small tapered lengths standing off the scalp"""
    m,k=scalp(c); P=c.P[:13380]; N=bl.normals(c.body); r=np.random.default_rng(seed); ids=np.where((m>.55))[0]; r.shuffle(ids); pick=[]; gap=.0135
    for i in ids:
        if all(np.linalg.norm(P[i]-P[j])>gap for j in pick): pick.append(i)
        if len(pick)>=n: break
    obs=[]
    for i in pick:
        p=P[i]; d=N[i]+np.array([0,0,.25]); d/=np.linalg.norm(d); L=ln*r.uniform(.65,1.25)*(.55+.45*np.clip((p[2]-k['ear'][2])/.08,0,1))*grow; s=np.clip(r.normal(size=3)*.35,-.4,.4); pts=[p-N[i]*.004,p+d*L*.4,p+(d+s*.4)*L*.8+np.array([0,0,-droop*L*.15]),p+(d+s)*L+np.array([0,0,-droop*L*.55])]; obs.append(tube([Vector(q) for q in pts],[r0*.8,r0,r0*.9,r0*.35],5))
    cap,F=shell(c,m,lambda P_,mm:np.full(len(P_),.0035)); obs.append(bl.mesh('cap',cap,F)); bl.sel(*obs); bpy.ops.object.join(); o=obs[0]; o.name=name; add(c,o,int(tris*1.7)*len(pick)+500,mat); c.cfg.setdefault('rigid',{})[name]='head'; return o
def locks(c,z,n=17,ln=.10,seed=0,mat='hair',tris=60,wid=.011,a0=62,name='hair'):
    """lank straight hair hanging from under a hat, in pointed locks"""
    k=skinp.face_marks(c); P=c.P[:13380]; r=np.random.default_rng(seed); t=bvh(c.body); obs=[]; cy=(k['mf']+k['back'])/2+.01
    for i in range(n):
        a=math.radians(a0+(360-2*a0)*i/(n-1)); d=Vector((math.sin(a),-math.cos(a),0)); h=t.ray_cast(Vector((0,cy,z))+d*.3,-d,.3)[0]
        if h is None: continue
        L=ln*r.uniform(.6,1.15); w=wid*r.uniform(.8,1.3); pts=[h+d*.004+Vector((0,0,.02)),h+d*.010,h+d*.013+Vector((0,0,-L*.5)),h+d*(.006+r.uniform(-.004,.010))+Vector((r.uniform(-.008,.008),0,-L))]; q=tube(pts,[w,w*1.15,w*.95,w*.06],6); Q=bl.co(q); c_=np.array(h); dn=np.array(d); u=(Q-c_)@dn; Q=Q-np.outer(u*.55-.001,dn); bl.setco(q,Q); obs.append(q)
    bl.sel(*obs); bpy.ops.object.join(); o=obs[0]; o.name=name; add(c,o,tris*len(obs),mat); c.cfg.setdefault('rigid',{})[name]='head'; return o
def mustache(c,w=.034,h=.0062,drop=.016,mat='hair2',name='tash'):
    k=skinp.face_marks(c); t=bvh(c.body); z=k['mz']+.0125; obs=[]
    on=lambda x,z_,o=.0025:(t.ray_cast(Vector((x,-1,z_)),Vector((0,1,0)),2)[0]+Vector((0,-o,0)))
    for s in (1,-1): obs.append(tube([on(s*.001,z,.003),on(s*w*.35,z+.001,.0045),on(s*w*.75,z-.004,.004),on(s*w,z-drop*.7,.003),on(s*w*1.04,z-drop*1.5,.002)],[h*.75,h,h*.9,h*.6,h*.12],6))
    bl.sel(*obs); bpy.ops.object.join(); o=obs[0]; o.name=name; add(c,o,260,mat); c.cfg.setdefault('rigid',{})[name]='head'; return o
def beardsolid(c,h=.009,point=.0,tris=700,mat='hair',seed=0,name='beard'):
    P=c.P[:13380]; hd=W[:13380,BI['head']]+W[:13380,BI['neck']]>.7; m=skinp.beard_mask(c,P)*hd; k=skinp.face_marks(c); lz=k['mz']
    m=m*(1-np.exp(-(P[:,0]/.030)**6-((P[:,2]-lz-.002)/.017)**4)*(P[:,1]<k['mf']+.03))
    def out(P,mm): u=np.clip((lz-P[:,2])/(lz-k['chinz']),0,1.3); return .002+(h-.002)*np.clip(mm,0,1)*np.clip(u*1.4,.25,1)
    V,F=shell(c,m,out,thr=.42); o=solid(name,V,F,.0036,2); Q=bl.co(o)
    if point: g=np.clip((lz-.012-Q[:,2])/.03,0,1)*np.exp(-(Q[:,0]/.03)**2); Q[:,2]-=point*g; Q[:,1]-=point*.4*g; bl.setco(o,Q)
    add(c,o,tris,mat); c.cfg.setdefault('rigid',{})[name]='head'; return o
def stroke3(P,pts,w,near=.035):
    """how strongly a drawn stroke covers each texel: distance to a path in space against a tapering width (metres)"""
    best=np.zeros(P.shape[:-1],np.float32); n=len(pts); ww=np.interp(np.linspace(0,1,n),np.linspace(0,1,len(w)),w)/2
    lo=pts.min(0)-near;hi=pts.max(0)+near; q=np.all((P>lo)&(P<hi),-1); 
    if not q.any(): return best
    Q=P[q]; r=np.zeros(len(Q),np.float32)
    for i in range(n-1):
        a,d=pts[i],pts[i+1]-pts[i]; t=np.clip(((Q-a)@d)/(d@d+1e-12),0,1); D_=np.linalg.norm(Q-a-t[:,None]*d,axis=1); wt=ww[i]+(ww[i+1]-ww[i])*t; r=np.maximum(r,np.clip((wt-D_)/.0009+.5,0,1))
    best[q]=r; return best
def onto(t,p,away=(0,0,0)):
    h=t.find_nearest(Vector(p)); return np.array(h[0])
def folds(line=1.,cache=None):
    """folds as someone would draw them: lines that start where cloth is caught (armpit, elbow, belt, crotch, knee, ankle) and taper off, over what the cloth itself shows"""
    def fn(c,D,nm,ao,Kp,mask,mats,P,N):
        if cache: np.savez(cache,D=D,nm=nm.astype(np.float32),ao=ao,Kp=Kp,mask=mask,P=P,N=N)
        s=D.shape[0]/1024; m=mask.astype(np.float32); er=ndi.binary_erosion(mask,iterations=int(3*s)); edge=np.zeros_like(mask)
        edge[:,1:]|=Kp[:,1:]!=Kp[:,:-1]; edge[1:]|=Kp[1:]!=Kp[:-1]; er&=~ndi.binary_dilation(edge,iterations=int(3*s))
        bl_=lambda a,g:ndi.gaussian_filter(a*m,g)/np.maximum(ndi.gaussian_filter(m,g),1e-3)
        nx=bl_(nm[...,0],3.2*s); ny=bl_(nm[...,1],3.2*s); cv=(np.gradient(nx,axis=1)-np.gradient(ny,axis=0))*s; out=D.copy(); H=c.HB
        for k,mt in enumerate(mats):
            q=mask&(Kp==k)
            if mt in('hair','iron','brass','root','felt','boot','leather','brace') or q.sum()<900: continue
            sd=np.percentile(np.abs(cv[q]),80)+1e-6
            for cond,mul in ((cv<-sd*1.25,np.array((.66,.60,.70))),(cv>sd*2.1,None)):
                a=cond&q&er; lab,n=ndi.label(a,np.ones((3,3)))
                if n: a=np.isin(lab,1+np.where(ndi.sum(a,lab,range(1,n+1))>130*s*s)[0])
                if mul is not None: out[a]=D[a]*mul
                else: out[a]=np.minimum(D[a]*1.16,1)
        T=bvh(c.cfg['_surf']) if c.cfg.get('_surf') else None
        for (mt,pts,w) in c.cfg.get('strokes',lambda c:[])(c):
            q=mask&np.isin(Kp,[k for k,x in enumerate(mats) if x==mt]); pp=crom(pts,9); pp=np.array([onto(T,p) for p in pp]) if T else pp; a=stroke3(P,pp,np.array(w)*line*.001)*q; out=out*(1-a[...,None])+K*1.4*a[...,None]
        return out
    return fn
def dress(c):
    """where a shirt and trousers fold on a man at work"""
    H=c.HB; zw=waistz(c); r=np.random.default_rng(c.cfg.get('seed',1)); S=[]; hy=H['hips'][1]
    for s,sg in (('L',1),('R',-1)):
        ua=np.array(H[f'upper_arm.{s}']);fa=np.array(H[f'forearm.{s}']); ap=np.array([ua[0]-sg*.045,ua[1],ua[2]-.085]); d=(fa-ua)/np.linalg.norm(fa-ua)
        for fy in (-1,1):
            o=np.array([0,fy*.075,0]); 
            S+=[('linen',[ap+o,ap+o+np.array([-sg*.055,fy*.02,.022]),ap+o+np.array([-sg*.115,fy*.02,.018])],[3.6,2.6,.2]),('linen',[ap+o+np.array([-sg*.01,0,-.03]),ap+o+np.array([-sg*.06,fy*.02,-.045]),ap+o+np.array([-sg*.10,fy*.02,-.085])],[3.2,2.2,.2]),('linen',[ap+o+np.array([sg*.02,0,.02]),ap+o+np.array([sg*.035,0,.075])],[3.4,.2])]
            for t,l in ((.42,.05),(.62,.06),(.86,.045)): p=ua+d*np.linalg.norm(fa-ua)*t; u=np.cross(d,[0,fy,0]); S.append(('linen',[p+u*.05+o*.6,p+o*.9-d*.012,p-u*.03+o*.8-d*.03],[.2,2.6,.2]))
        for k in range(5): x=sg*(.03+.026*k+r.uniform(-.006,.006)); h=r.uniform(.05,.13); S.append(('linen',[np.array([x,hy-.13,zw+.012]),np.array([x+sg*.006,hy-.13,zw+h*.5]),np.array([x+sg*.018,hy-.13,zw+h])],[3.0,2.0,.2]))
        for k in range(4): x=sg*(.03+.032*k); h=r.uniform(.05,.12); S.append(('linen',[np.array([x,hy+.13,zw+.012]),np.array([x+sg*.004,hy+.13,zw+h])],[2.8,.2]))
        th=np.array(H[f'thigh.{s}']);kn=np.array(H[f'shin.{s}']);ft=np.array(H[f'foot.{s}']); cr=np.array([sg*.012,hy-.09,th[2]-.075])
        for dx,dz in ((.075,.035),(.095,-.005),(.085,-.055)): S.append(('trouser',[cr,cr+np.array([sg*dx*.5,-.02,dz*.4]),cr+np.array([sg*dx,-.02,dz])],[3.6,2.4,.2]))
        for dz,l in ((.045,.075),(.0,.09),(-.05,.07)): S.append(('trouser',[kn+np.array([-sg*.045,-.05,dz]),kn+np.array([0,-.08,dz-.012]),kn+np.array([sg*(l-.03),-.06,dz+.012])],[.3,2.8,.2]))
        for dz in (.02,-.035): S.append(('trouser',[kn+np.array([-sg*.05,.05,dz]),kn+np.array([0,.08,dz-.015]),kn+np.array([sg*.045,.05,dz])],[.3,3.4,.3]))
        for dz in (.085,.12,.16): S.append(('trouser',[ft+np.array([-sg*.05,-.04,dz]),ft+np.array([0,-.07,dz-.014]),ft+np.array([sg*.05,-.04,dz+.008])],[.3,2.8,.2]))
        S.append(('trouser',[th+np.array([sg*.085,0,-.02]),kn+np.array([sg*.06,0,.0]),ft+np.array([sg*.05,.01,.09])],[1.3,1.3,1.3]))
    S.append(('trouser',[np.array([0,hy-.12,zw-.03]),np.array([.003,hy-.13,zw-.10]),np.array([0,hy-.10,zw-.17])],[1.6,1.8,1.4]))
    return S
def flat(P,col,seed=0,wash=.10,grime=None,hem=None,patch=None):
    """a flat paint, one darker wash over part of it, and grime only where it would gather"""
    n=pt.vnoise(P,3.1,seed)*.75+pt.vnoise(P,9,seed+1)*.25; c=np.ones_like(P)*np.array(col); c[n>.63]*=1-wash
    if grime is not None and hem is not None:
        g=np.clip((hem-P[...,2])/.10,-1,1)+(pt.vnoise(P*np.array((1,1,.5)),26,seed+7)-.5)*1.5; c[g>.35]=c[g>.35]*.4+np.array(grime)*.6
    elif grime is not None:
        g=pt.vnoise(P,5.5,seed+17); q=(g>.80)&(g<.9); c[q]=c[q]*.72+np.array(grime)*.28
    return c,np.full(P.shape[:-1],.95),np.zeros(P.shape[:-1]),None
def hairpaint(P,N,col,seed=0,shine=(2.5,2.0,2.0),curl=95):
    """near black, with short hooked strokes of light where the coils catch it"""
    c=np.ones_like(P)*np.array(col); a=pt.vnoise(P,curl,seed); r=pt.ridged(P,curl*.8,1,seed+3); lit=pt.smoothstep(.05,.7,N[...,2]+pt.vnoise(P,14,seed+5)*.5-.25); h=(r>.90)&(a>.60-.18*lit)&(lit>.2); c[h]=np.minimum(np.array(col)*np.array(shine),1); return c,np.full(P.shape[:-1],.95),np.zeros(P.shape[:-1]),None
if __name__=='__main__':
    c=start(dict(name='t',shape=dict(race={'african':1},age=.13,muscle=.86,weight=.52,height=.05,prop=.75),warp=warp(eye=(1.14,1.6)))); f=Face(c)
    st=dict(tone=(.40,.235,.155),hair=(.045,.032,.034),lip=(.40,.205,.165),browgap=5.6,browt=6.6); eye_tex('/tmp/eye.webp'); p=draw(f,st); preview(f,p,st,'/tmp/face.png'); log('ok')
